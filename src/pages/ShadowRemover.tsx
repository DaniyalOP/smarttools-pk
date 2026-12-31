import {
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  FileText,
  Paintbrush,
  Redo2,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { FileDropzone } from '../components/ui/FileDropzone';
import { StatusBanner } from '../components/ui/StatusBanner';
import { ToolPageShell } from '../components/ui/ToolPageShell';
import { useProgress } from '../context/ProgressContext';
import { getToolBySlug } from '../data/tools';
import { formatBytes } from '../utils/format';
import { applySeo } from '../utils/seo';
import { NotFoundPage } from './NotFoundPage';

type RemovalMode = 'balanced' | 'hard' | 'document';

interface ShadowRegion {
  x: number; // 0..1000 normalized
  y: number;
  w: number;
  h: number;
  intensity: number; // 0.1..1
  hardness: 'soft' | 'hard';
}

interface ShadowAnalysis {
  regions: ShadowRegion[];
  recommendedLift: number;
  recommendedFeather: number;
  warmthShift: number;
  summary: string;
}

interface CaptchaChallenge {
  id: string;
  question: string;
}

const CONSENT_KEY = 'smarttools_shadow_consent_v1';
const MAX_MB = 25;
const MAX_BYTES = MAX_MB * 1024 * 1024;
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_MASK_HISTORY = 20;
const MAX_WORK_DIM = 1600;

function readConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === 'accepted';
  } catch {
    return false;
  }
}

function saveConsent(): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, 'accepted');
  } catch {
    // Ignore storage errors
  }
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Separable O(W*H) moving-average box blur on a Float32Array plane.
 * Used for smooth illumination-envelope estimation (Retinex shadow removal).
 */
function boxBlurFloat(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const r = Math.max(1, Math.min(radius, Math.floor(Math.min(w, h) / 2)));
  const temp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const inv = 1 / (2 * r + 1);

  // Horizontal pass
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    let sum = src[row] * (r + 1);
    for (let x = 1; x <= r; x += 1) {
      sum += src[row + Math.min(w - 1, x)];
    }
    for (let x = 0; x < w; x += 1) {
      temp[row + x] = sum * inv;
      const outIdx = Math.max(0, x - r);
      const inIdx = Math.min(w - 1, x + r + 1);
      sum += src[row + inIdx] - src[row + outIdx];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x += 1) {
    let sum = temp[x] * (r + 1);
    for (let y = 1; y <= r; y += 1) {
      sum += temp[Math.min(h - 1, y) * w + x];
    }
    for (let y = 0; y < h; y += 1) {
      dst[y * w + x] = sum * inv;
      const outIdx = Math.max(0, y - r) * w + x;
      const inIdx = Math.min(h - 1, y + r + 1) * w + x;
      sum += temp[inIdx] - temp[outIdx];
    }
  }

  return dst;
}

/**
 * Downscales an image strictly for API lighting analysis (fast upload, privacy-safe).
 */
function buildAnalysisDataUrl(sourceCanvas: HTMLCanvasElement, mime: string): string {
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(sourceCanvas.width, sourceCanvas.height));
  const w = Math.max(1, Math.round(sourceCanvas.width * scale));
  const h = Math.max(1, Math.round(sourceCanvas.height * scale));
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  const safeMime = mime === 'image/png' ? 'image/png' : mime === 'image/webp' ? 'image/webp' : 'image/jpeg';
  return tmp.toDataURL(safeMime, 0.85);
}

function buildBinaryMaskPng(maskCanvas: HTMLCanvasElement, maxDim = 1024): string {
  const scale = Math.min(1, maxDim / Math.max(maskCanvas.width, maskCanvas.height));
  const w = Math.max(1, Math.round(maskCanvas.width * scale));
  const h = Math.max(1, Math.round(maskCanvas.height * scale));
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(maskCanvas, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let anyPainted = false;
  for (let i = 0; i < d.length; i += 4) {
    const isPainted = d[i] > 20 || d[i + 2] > 20;
    const v = isPainted ? 255 : 0;
    if (v === 255) anyPainted = true;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  if (!anyPainted) return '';
  ctx.putImageData(img, 0, 0);
  return tmp.toDataURL('image/png');
}

function maskHasAnyPaint(maskCanvas: HTMLCanvasElement): boolean {
  const w = maskCanvas.width;
  const h = maskCanvas.height;
  if (w === 0 || h === 0) return false;
  const ctx = maskCanvas.getContext('2d');
  if (!ctx) return false;
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < d.length; i += 16) {
    if (d[i] > 12) return true;
  }
  return false;
}

/**
 * Computes a smooth local bright illumination envelope on a small grid
 * so even huge cast shadows across a photo are accurately measured relative
 * to surrounding sunlit surfaces.
 */
function buildIlluminationMap(
  sourceCanvas: HTMLCanvasElement,
  gridSize: number,
  useMaxEnvelope: boolean,
): { rMap: Float32Array; gMap: Float32Array; bMap: Float32Array; lumMap: Float32Array; gw: number; gh: number } {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const scale = Math.min(1, gridSize / Math.max(w, h));
  const gw = Math.max(8, Math.round(w * scale));
  const gh = Math.max(8, Math.round(h * scale));

  const small = document.createElement('canvas');
  small.width = gw;
  small.height = gh;
  const sCtx = small.getContext('2d');
  if (!sCtx) {
    return {
      rMap: new Float32Array(gw * gh).fill(210),
      gMap: new Float32Array(gw * gh).fill(210),
      bMap: new Float32Array(gw * gh).fill(210),
      lumMap: new Float32Array(gw * gh).fill(210),
      gw,
      gh,
    };
  }
  sCtx.drawImage(sourceCanvas, 0, 0, gw, gh);
  const gd = sCtx.getImageData(0, 0, gw, gh).data;

  const rRaw = new Float32Array(gw * gh);
  const gRaw = new Float32Array(gw * gh);
  const bRaw = new Float32Array(gw * gh);
  const lumRaw = new Float32Array(gw * gh);

  for (let i = 0; i < gw * gh; i += 1) {
    const p = i * 4;
    rRaw[i] = gd[p];
    gRaw[i] = gd[p + 1];
    bRaw[i] = gd[p + 2];
    lumRaw[i] = 0.2126 * gd[p] + 0.7152 * gd[p + 1] + 0.0722 * gd[p + 2];
  }

  if (useMaxEnvelope) {
    // 2D local max dilation (captures true white paper / sunlit surface ignoring text & cast shadows)
    const rad = Math.max(4, Math.round(Math.max(gw, gh) * 0.065));
    const dTempR = new Float32Array(gw * gh);
    const dTempG = new Float32Array(gw * gh);
    const dTempB = new Float32Array(gw * gh);
    const dTempL = new Float32Array(gw * gh);

    for (let y = 0; y < gh; y += 1) {
      const row = y * gw;
      for (let x = 0; x < gw; x += 1) {
        let bestL = -1;
        let br = 0;
        let bg = 0;
        let bb = 0;
        const x0 = Math.max(0, x - rad);
        const x1 = Math.min(gw - 1, x + rad);
        for (let k = x0; k <= x1; k += 2) {
          const l = lumRaw[row + k];
          if (l > bestL) {
            bestL = l;
            br = rRaw[row + k];
            bg = gRaw[row + k];
            bb = bRaw[row + k];
          }
        }
        dTempR[row + x] = br;
        dTempG[row + x] = bg;
        dTempB[row + x] = bb;
        dTempL[row + x] = bestL;
      }
    }

    const rDil = new Float32Array(gw * gh);
    const gDil = new Float32Array(gw * gh);
    const bDil = new Float32Array(gw * gh);
    const lDil = new Float32Array(gw * gh);

    for (let x = 0; x < gw; x += 1) {
      for (let y = 0; y < gh; y += 1) {
        let bestL = -1;
        let br = 0;
        let bg = 0;
        let bb = 0;
        const y0 = Math.max(0, y - rad);
        const y1 = Math.min(gh - 1, y + rad);
        for (let k = y0; k <= y1; k += 2) {
          const idx = k * gw + x;
          const l = dTempL[idx];
          if (l > bestL) {
            bestL = l;
            br = dTempR[idx];
            bg = dTempG[idx];
            bb = dTempB[idx];
          }
        }
        const out = y * gw + x;
        rDil[out] = br;
        gDil[out] = bg;
        bDil[out] = bb;
        lDil[out] = bestL;
      }
    }

    const blurR = Math.max(3, Math.round(rad * 0.75));
    return {
      rMap: boxBlurFloat(boxBlurFloat(rDil, gw, gh, blurR), gw, gh, blurR),
      gMap: boxBlurFloat(boxBlurFloat(gDil, gw, gh, blurR), gw, gh, blurR),
      bMap: boxBlurFloat(boxBlurFloat(bDil, gw, gh, blurR), gw, gh, blurR),
      lumMap: boxBlurFloat(boxBlurFloat(lDil, gw, gh, blurR), gw, gh, blurR),
      gw,
      gh,
    };
  }

  const blurR = Math.max(5, Math.round(Math.max(gw, gh) * 0.08));
  return {
    rMap: boxBlurFloat(boxBlurFloat(rRaw, gw, gh, blurR), gw, gh, blurR),
    gMap: boxBlurFloat(boxBlurFloat(gRaw, gw, gh, blurR), gw, gh, blurR),
    bMap: boxBlurFloat(boxBlurFloat(bRaw, gw, gh, blurR), gw, gh, blurR),
    lumMap: boxBlurFloat(boxBlurFloat(lumRaw, gw, gh, blurR), gw, gh, blurR),
    gw,
    gh,
  };
}

function sampleMapBilinear(map: Float32Array, gw: number, gh: number, u: number, v: number): number {
  const fx = clamp(u * (gw - 1), 0, gw - 1.001);
  const fy = clamp(v * (gh - 1), 0, gh - 1.001);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const idx = y0 * gw + x0;
  const top = map[idx] + (map[idx + 1] - map[idx]) * tx;
  const bot = map[idx + gw] + (map[idx + gw + 1] - map[idx + gw]) * tx;
  return top + (bot - top) * ty;
}

/**
 * Automatic computer-vision shadow detector: compares each pixel against its
 * local bright illumination envelope (plus slight cool blue-shift check) to
 * visibly paint a clean editable magenta mask onto cast shadows!
 */
/**
 * Fast separable alpha blur on a small grid (avoids freezing mobile browsers
 * with full-resolution ctx.filter='blur(...)').
 */
function buildBlurredAlphaGrid(
  canvas: HTMLCanvasElement,
  gridSize: number,
  radiusPxAtFullRes: number,
): { alpha: Float32Array; gw: number; gh: number } {
  const w = canvas.width;
  const h = canvas.height;
  const scale = Math.min(1, gridSize / Math.max(w, h));
  const gw = Math.max(12, Math.round(w * scale));
  const gh = Math.max(12, Math.round(h * scale));
  const small = document.createElement('canvas');
  small.width = gw;
  small.height = gh;
  const ctx = small.getContext('2d');
  if (!ctx) return { alpha: new Float32Array(gw * gh), gw, gh };
  ctx.drawImage(canvas, 0, 0, gw, gh);
  const d = ctx.getImageData(0, 0, gw, gh).data;
  const raw = new Float32Array(gw * gh);
  for (let i = 0; i < gw * gh; i += 1) {
    raw[i] = d[i * 4 + 3] / 255;
  }
  const rad = Math.max(1, Math.round(radiusPxAtFullRes * scale));
  const pass1 = boxBlurFloat(raw, gw, gh, rad);
  const pass2 = boxBlurFloat(pass1, gw, gh, rad);
  return { alpha: pass2, gw, gh };
}

function paintAutoDetectedShadowMask(
  sourceCanvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement,
  regions: ShadowRegion[],
  sensitivityPct: number,
): number {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d');
  const mCtx = maskCanvas.getContext('2d');
  if (!srcCtx || !mCtx) return 0;

  // Preserve user-painted strokes! Only resize if dimensions differ.
  if (maskCanvas.width !== w || maskCanvas.height !== h) {
    maskCanvas.width = w;
    maskCanvas.height = h;
  }

  const existing = mCtx.getImageData(0, 0, w, h);
  const od = existing.data;
  const srcImg = srcCtx.getImageData(0, 0, w, h);
  const sd = srcImg.data;

  // Build local sunlit envelope directly from sourceCanvas
  const env = buildIlluminationMap(sourceCanvas, 180, true);
  // Global 88th-percentile reference luminance (sunlit wall/surface)
  const hist = new Uint32Array(256);
  let total = 0;
  for (let i = 0; i < sd.length; i += 16) {
    const l = Math.min(255, Math.round(0.2126 * sd[i] + 0.7152 * sd[i + 1] + 0.0722 * sd[i + 2]));
    hist[l] += 1;
    total += 1;
  }
  let acc = 0;
  let globalLit = 220;
  for (let l = 0; l < 256; l += 1) {
    acc += hist[l];
    if (acc >= total * 0.88) {
      globalLit = Math.max(100, l);
      break;
    }
  }

  const sens = clamp(sensitivityPct / 100, 0.1, 0.98);
  // Catch medium wall shadows (ratio 0.65-0.88) as well as deep hard shadows!
  const ratioCutoff = 0.72 + sens * 0.21;

  let totalMaskedPixels = 0;
  const hasRegions = regions.length > 0;

  for (let y = 0; y < h; y += 1) {
    const v = y / Math.max(1, h - 1);
    for (let x = 0; x < w; x += 1) {
      const u = x / Math.max(1, w - 1);
      const p = (y * w + x) * 4;
      const oldA = od[p + 3];

      const r = sd[p];
      const g = sd[p + 1];
      const b = sd[p + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const isTooDarkObject = lum < 22;

      // Also skip very saturated objects (skin, colored clothing) unless clearly shadowed
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      const localLit = Math.max(sampleMapBilinear(env.lumMap, env.gw, env.gh, u, v), globalLit * 0.82);
      const ratio = lum / Math.max(1, localLit);
      const coolBonus = b >= r ? 0.04 : 0;

      let score = 0;
      if (!isTooDarkObject && ratio + coolBonus < ratioCutoff) {
        score = smoothstep(ratioCutoff, ratioCutoff - 0.22, ratio - coolBonus);
        // Gently reduce accidental masking of vibrant colored foreground clothes
        if (sat > 0.38) score *= 0.45;
      }

      if (hasRegions) {
        const px1000 = u * 1000;
        const py1000 = v * 1000;
        for (let k = 0; k < regions.length; k += 1) {
          const rg = regions[k];
          if (px1000 >= rg.x && px1000 <= rg.x + rg.w && py1000 >= rg.y && py1000 <= rg.y + rg.h) {
            if (ratio < 0.94 && !isTooDarkObject) {
              score = Math.max(score, Math.min(1, 0.65 + rg.intensity * 0.35));
            }
          }
        }
      }

      const detectedA = score > 0.08 ? Math.round(clamp(score * 1.15, 0, 1) * 245) : 0;
      // Merge: keep whichever alpha is stronger so manual paint is NEVER erased!
      const mergedA = Math.max(oldA, detectedA);
      if (mergedA > 0) {
        od[p] = 217;
        od[p + 1] = 70;
        od[p + 2] = 239;
        od[p + 3] = mergedA;
        totalMaskedPixels += 1;
      }
    }
  }

  mCtx.putImageData(existing, 0, 0);
  return Math.round((totalMaskedPixels / (w * h)) * 100);
}

/**
 * Robust percentile helper (ignores outlier white specular dots & dark foreground objects).
 */
function percentileFromSorted(arr: number[], pct: number): number {
  if (arr.length === 0) return 0;
  return arr[Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * pct)))];
}

/**
 * High-quality, physics-based shadow removal engine:
 * - "document": True multi-scale illumination division (turns shadowed paper crisp white with dark text)
 * - "hard": Strong per-channel RGB match to bright sunlit surroundings (ignores dark hair/clothes on border!)
 *           so hard cast shadows on walls, floors, and backdrops visibly blend away
 * - "balanced": Natural local-envelope shadow lift preserving skin tones and surface grain
 */
function renderShadowLiftedCanvas(
  sourceCanvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement,
  regions: ShadowRegion[],
  mode: RemovalMode,
  strengthPct: number,
  featherPx: number,
  colorMatchPct: number,
  brightnessBoost: number,
  useRegions: boolean,
): { canvas: HTMLCanvasElement; liftPct: number } {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d');
  if (!srcCtx) return { canvas: sourceCanvas, liftPct: 0 };

  const srcImg = srcCtx.getImageData(0, 0, w, h);
  const sd = srcImg.data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return { canvas: sourceCanvas, liftPct: 0 };
  const outImg = outCtx.createImageData(w, h);
  const od = outImg.data;

  const strength = clamp(strengthPct / 100, 0, 1);
  const colorMatch = clamp(colorMatchPct / 100, 0, 1);
  const extraBright = brightnessBoost; // -20..+40

  // --- MODE 1: DOCUMENT / WHITE PAPER (Works across whole page OR masked zone) ---
  if (mode === 'document') {
    const hasMask = maskHasAnyPaint(maskCanvas);
    const env = buildIlluminationMap(sourceCanvas, 200, true);
    const maskGrid = hasMask ? buildBlurredAlphaGrid(maskCanvas, 240, Math.max(2, featherPx * 0.8)) : null;

    let deltaSum = 0;
    let deltaCount = 0;

    for (let y = 0; y < h; y += 1) {
      const v = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x += 1) {
        const u = x / Math.max(1, w - 1);
        const p = (y * w + x) * 4;
        const r = sd[p];
        const g = sd[p + 1];
        const b = sd[p + 2];
        const a = sd[p + 3];

        const m = maskGrid ? sampleMapBilinear(maskGrid.alpha, maskGrid.gw, maskGrid.gh, u, v) : 1;
        if (m <= 0.005 || a === 0) {
          od[p] = r;
          od[p + 1] = g;
          od[p + 2] = b;
          od[p + 3] = a;
          continue;
        }

        const er = Math.max(45, sampleMapBilinear(env.rMap, env.gw, env.gh, u, v));
        const eg = Math.max(45, sampleMapBilinear(env.gMap, env.gw, env.gh, u, v));
        const eb = Math.max(45, sampleMapBilinear(env.bMap, env.gw, env.gh, u, v));
        const eLum = Math.max(45, sampleMapBilinear(env.lumMap, env.gw, env.gh, u, v));

        const dr = colorMatch > 0.2 ? (r / er) * 248 : (r / eLum) * 248;
        const dg = colorMatch > 0.2 ? (g / eg) * 248 : (g / eLum) * 248;
        const db = colorMatch > 0.2 ? (b / eb) * 248 : (b / eLum) * 248;

        const nr = Math.pow(clamp(dr / 255, 0, 1), 0.9) * 255 + extraBright * 0.7;
        const ng = Math.pow(clamp(dg / 255, 0, 1), 0.9) * 255 + extraBright * 0.7;
        const nb = Math.pow(clamp(db / 255, 0, 1), 0.9) * 255 + extraBright * 0.7;

        const blend = m * strength;
        const fr = clampByte(r + (nr - r) * blend);
        const fg = clampByte(g + (ng - g) * blend);
        const fb = clampByte(b + (nb - b) * blend);
        od[p] = fr;
        od[p + 1] = fg;
        od[p + 2] = fb;
        od[p + 3] = a;

        if ((x + y) % 13 === 0) {
          deltaSum += Math.abs(fr - r) + Math.abs(fg - g) + Math.abs(fb - b);
          deltaCount += 3;
        }
      }
    }

    outCtx.putImageData(outImg, 0, 0);
    return { canvas: outCanvas, liftPct: deltaCount ? Math.round((deltaSum / deltaCount / 255) * 100) : 0 };
  }

  // --- MODES 2 & 3: HARD SHADOW / BALANCED ---
  const rawMask = document.createElement('canvas');
  rawMask.width = w;
  rawMask.height = h;
  const rawCtx = rawMask.getContext('2d');
  if (!rawCtx) return { canvas: sourceCanvas, liftPct: 0 };

  const userPainted = maskHasAnyPaint(maskCanvas);
  rawCtx.clearRect(0, 0, w, h);
  if (userPainted) {
    rawCtx.drawImage(maskCanvas, 0, 0, w, h);
  }

  if (useRegions && regions.length > 0 && !userPainted) {
    for (const rg of regions) {
      const rx = (rg.x / 1000) * w;
      const ry = (rg.y / 1000) * h;
      const rw = (rg.w / 1000) * w;
      const rh = (rg.h / 1000) * h;
      rawCtx.save();
      rawCtx.translate(rx + rw / 2, ry + rh / 2);
      rawCtx.scale(Math.max(8, rw * 0.56), Math.max(8, rh * 0.56));
      const grad = rawCtx.createRadialGradient(0, 0, 0.35, 0, 0, 1);
      grad.addColorStop(0, `rgba(255,255,255,${clamp(rg.intensity, 0.7, 1)})`);
      grad.addColorStop(0.8, 'rgba(255,255,255,0.85)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      rawCtx.fillStyle = grad;
      rawCtx.beginPath();
      rawCtx.arc(0, 0, 1, 0, Math.PI * 2);
      rawCtx.fill();
      rawCtx.restore();
    }
  }

  const blurAmount =
    mode === 'hard'
      ? Math.max(2, Math.round(featherPx * 0.65))
      : Math.max(3, Math.round(featherPx * 1.1));

  const softGrid = buildBlurredAlphaGrid(rawMask, 240, blurAmount);
  const ringGrid = buildBlurredAlphaGrid(rawMask, 160, Math.max(14, Math.round(Math.max(w, h) * 0.04)));

  const rawMaskData = rawCtx.getImageData(0, 0, w, h).data;
  const shdR: number[] = [];
  const shdG: number[] = [];
  const shdB: number[] = [];
  const shdL: number[] = [];
  const ringPixels: Array<{ r: number; g: number; b: number; l: number }> = [];
  const globalBrightPixels: Array<{ r: number; g: number; b: number; l: number }> = [];

  const step = Math.max(4, Math.floor((w * h) / 7000) * 4);
  for (let i = 0; i < sd.length; i += step) {
    const px = (i / 4) % w;
    const py = Math.floor(i / 4 / w);
    const u = px / Math.max(1, w - 1);
    const v = py / Math.max(1, h - 1);
    const inside = rawMaskData[i + 3] > 60;
    const ringVal = sampleMapBilinear(ringGrid.alpha, ringGrid.gw, ringGrid.gh, u, v);
    const nearOutside = !inside && ringVal > 0.04 && ringVal < 0.7;
    const r = sd[i];
    const g = sd[i + 1];
    const b = sd[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    if (inside && lum > 16) {
      shdR.push(r);
      shdG.push(g);
      shdB.push(b);
      shdL.push(lum);
    } else if (nearOutside && lum > 40) {
      ringPixels.push({ r, g, b, l: lum });
    }
    if (!inside && lum > 110) {
      globalBrightPixels.push({ r, g, b, l: lum });
    }
  }

  shdR.sort((a, b) => a - b);
  shdG.sort((a, b) => a - b);
  shdB.sort((a, b) => a - b);
  shdL.sort((a, b) => a - b);

  // Typical shadow pixel color (45th percentile avoids bright leaks inside loose brush strokes!)
  const baseShdR = Math.max(15, shdR.length ? percentileFromSorted(shdR, 0.45) : 140);
  const baseShdG = Math.max(15, shdG.length ? percentileFromSorted(shdG, 0.45) : 140);
  const baseShdB = Math.max(15, shdB.length ? percentileFromSorted(shdB, 0.45) : 140);
  const baseShdL = Math.max(15, shdL.length ? percentileFromSorted(shdL, 0.45) : 140);

  // Pick TRUE LIT background pixels around the mask — IGNORE dark hair, clothes & dark corners!
  const brightRing = ringPixels.filter((p) => p.l > baseShdL * 1.12);
  let refPool = brightRing.length >= 18 ? brightRing : ringPixels;

  // If the surrounding border didn't have enough sunlit pixels (e.g. mask covered whole shadow side),
  // fall back to sunlit regions across the photo so we still lift the shadow convincingly!
  const sortedRefL = refPool.map((p) => p.l).sort((a, b) => a - b);
  const refCheckL = sortedRefL.length ? percentileFromSorted(sortedRefL, 0.78) : 0;
  if (globalBrightPixels.length >= 25 && refCheckL < baseShdL * 1.2) {
    refPool = globalBrightPixels;
  }

  // Sort reference pool by luminance and average the upper-lit slice (72nd–90th percentile)
  // so target (R, G, B) matches the ACTUAL sunlit wall/surface hue and brightness!
  refPool.sort((a, b) => a.l - b.l);
  let targetR = Math.min(248, baseShdR * 1.38);
  let targetG = Math.min(248, baseShdG * 1.38);
  let targetB = Math.min(248, baseShdB * 1.38);
  let targetLum = Math.min(248, baseShdL * 1.38);

  if (refPool.length > 0) {
    const startIdx = Math.floor(refPool.length * 0.7);
    const endIdx = Math.max(startIdx + 1, Math.floor(refPool.length * 0.92));
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sl = 0;
    let cnt = 0;
    for (let i = startIdx; i < endIdx; i += 1) {
      sr += refPool[i].r;
      sg += refPool[i].g;
      sb += refPool[i].b;
      sl += refPool[i].l;
      cnt += 1;
    }
    if (cnt > 0) {
      targetR = sr / cnt;
      targetG = sg / cnt;
      targetB = sb / cnt;
      targetLum = sl / cnt;
    }
  }

  // Guarantee meaningful lift when user actively asks to remove a shadow
  const minRatio = mode === 'hard' ? 1.22 : 1.14;
  if (targetLum < baseShdL * minRatio) {
    const boost = minRatio / Math.max(0.1, targetLum / baseShdL);
    targetR = Math.min(250, targetR * boost);
    targetG = Math.min(250, targetG * boost);
    targetB = Math.min(250, targetB * boost);
    targetLum = Math.min(250, targetLum * boost);
  }

  const maxGain = mode === 'hard' ? 3.8 : 2.8;
  const lumGain = clamp(targetLum / baseShdL, 1.12, maxGain);
  const chGainR = clamp(targetR / baseShdR, 1.05, maxGain * 1.08);
  const chGainG = clamp(targetG / baseShdG, 1.05, maxGain * 1.05);
  const chGainB = clamp(targetB / baseShdB, 0.98, maxGain);

  const gR = lumGain + (chGainR - lumGain) * colorMatch;
  const gG = lumGain + (chGainG - lumGain) * colorMatch;
  const gB = lumGain + (chGainB - lumGain) * colorMatch;

  // Additive offset matches flat shadow-on-wall difference directly while keeping fine wall grain
  const offsetR = (targetR - baseShdR) * (mode === 'hard' ? 0.55 : 0.35);
  const offsetG = (targetG - baseShdG) * (mode === 'hard' ? 0.55 : 0.35);
  const offsetB = (targetB - baseShdB) * (mode === 'hard' ? 0.55 : 0.35);

  const localEnv = buildIlluminationMap(sourceCanvas, 150, true);

  let deltaSum = 0;
  let deltaCount = 0;

  for (let y = 0; y < h; y += 1) {
    const v = y / Math.max(1, h - 1);
    for (let x = 0; x < w; x += 1) {
      const u = x / Math.max(1, w - 1);
      const p = (y * w + x) * 4;
      const r = sd[p];
      const g = sd[p + 1];
      const b = sd[p + 2];
      const a = sd[p + 3];

      const rawM = sampleMapBilinear(softGrid.alpha, softGrid.gw, softGrid.gh, u, v);
      if (rawM <= 0.005 || a === 0) {
        od[p] = r;
        od[p + 1] = g;
        od[p + 2] = b;
        od[p + 3] = a;
        continue;
      }

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // Full crisp coverage inside mask (soft transition only at outer feather rim)
      const m = mode === 'hard' ? smoothstep(0.05, 0.72, rawM) : smoothstep(0.02, 0.85, rawM);

      // Blend multiplicative gain (preserves wall/skin texture) + additive RGB match (eliminates wall shadow cleanly!)
      let nr = (r * gR) * 0.45 + (r + offsetR) * 0.55 + extraBright;
      let ng = (g * gG) * 0.45 + (g + offsetG) * 0.55 + extraBright;
      let nb = (b * gB) * 0.45 + (b + offsetB) * 0.55 + extraBright;

      // Blend gently with local bright sunlit envelope for uneven diagonal wall lighting
      const envR = Math.max(40, sampleMapBilinear(localEnv.rMap, localEnv.gw, localEnv.gh, u, v));
      const envG = Math.max(40, sampleMapBilinear(localEnv.gMap, localEnv.gw, localEnv.gh, u, v));
      const envB = Math.max(40, sampleMapBilinear(localEnv.bMap, localEnv.gw, localEnv.gh, u, v));
      const envMix = mode === 'hard' ? 0.35 : 0.22;
      nr = nr * (1 - envMix) + (r * clamp(envR / Math.max(20, baseShdR), 1.0, 2.2) + extraBright * 0.5) * envMix;
      ng = ng * (1 - envMix) + (g * clamp(envG / Math.max(20, baseShdG), 1.0, 2.2) + extraBright * 0.5) * envMix;
      nb = nb * (1 - envMix) + (b * clamp(envB / Math.max(20, baseShdB), 1.0, 2.2) + extraBright * 0.5) * envMix;

      // Only protect pixels ALREADY as bright as the sunlit wall — NEVER choke actual shadows!
      const alreadyLit = smoothstep(targetLum * 1.12, targetLum * 0.86, lum);
      const effectiveBlend = clamp(m * strength * alreadyLit, 0, 1);

      const roll = (val: number) => (val <= 242 ? val : 242 + (val - 242) * 0.32);

      const fr = clampByte(r + (roll(nr) - r) * effectiveBlend);
      const fg = clampByte(g + (roll(ng) - g) * effectiveBlend);
      const fb = clampByte(b + (roll(nb) - b) * effectiveBlend);
      od[p] = fr;
      od[p + 1] = fg;
      od[p + 2] = fb;
      od[p + 3] = a;

      if ((x + y) % 13 === 0) {
        deltaSum += Math.abs(fr - r) + Math.abs(fg - g) + Math.abs(fb - b);
        deltaCount += 3;
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return { canvas: outCanvas, liftPct: deltaCount ? Math.round((deltaSum / deltaCount / 255) * 100) : 0 };
}

export function ShadowRemoverWorkspace() {
  const { setTaskProgress, completeTaskProgress } = useProgress();

  const [consentGiven, setConsentGiven] = useState<boolean>(() => readConsent());
  const [showConsentModal, setShowConsentModal] = useState<boolean>(() => !readConsent());

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [imageDims, setImageDims] = useState<{ w: number; h: number } | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string>('');
  const [resultPreviewUrl, setResultPreviewUrl] = useState<string>('');

  const [mode, setMode] = useState<RemovalMode>('hard');
  const [brushSize, setBrushSize] = useState<number>(40);
  const [brushMode, setBrushMode] = useState<'paint' | 'erase'>('paint');
  const [autoDetect, setAutoDetect] = useState<boolean>(true);
  const [sensitivity, setSensitivity] = useState<number>(58);
  const [liftStrength, setLiftStrength] = useState<number>(85);
  const [feather, setFeather] = useState<number>(14);
  const [colorMatch, setColorMatch] = useState<number>(70);
  const [brightnessBoost, setBrightnessBoost] = useState<number>(4);

  const [undoCount, setUndoCount] = useState<number>(0);
  const [redoCount, setRedoCount] = useState<number>(0);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [hasResult, setHasResult] = useState<boolean>(false);
  const [showOriginalSplit, setShowOriginalSplit] = useState<boolean>(true);
  const [splitPos, setSplitPos] = useState<number>(50);
  const [analysis, setAnalysis] = useState<ShadowAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteCountdown, setDeleteCountdown] = useState<number | null>(null);
  const [exifInfo, setExifInfo] = useState<string | null>(null);

  const [freeUsesRemaining, setFreeUsesRemaining] = useState<number>(3);
  const [captchaRequired, setCaptchaRequired] = useState<boolean>(false);
  const [captchaChallenge, setCaptchaChallenge] = useState<CaptchaChallenge | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState<string>('');
  const [showCaptchaModal, setShowCaptchaModal] = useState<boolean>(false);

  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const resultCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const drawingRef = useRef<boolean>(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const draggingSplitRef = useRef<boolean>(false);
  const undoStackRef = useRef<ImageData[]>([]);
  const redoStackRef = useRef<ImageData[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (typeof data.freeUsesRemaining === 'number') setFreeUsesRemaining(data.freeUsesRemaining);
        if (typeof data.captchaRequired === 'boolean') setCaptchaRequired(data.captchaRequired);
      })
      .catch(() => {
        // Ignore silent status pre-check failure
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (deleteCountdown === null || deleteCountdown <= 0) return;
    const t = window.setTimeout(() => {
      setDeleteCountdown((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [deleteCountdown]);

  const loadCaptchaChallenge = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/captcha', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as CaptchaChallenge;
      if (data?.id && data?.question) {
        setCaptchaChallenge(data);
        setCaptchaAnswer('');
        setShowCaptchaModal(true);
      }
    } catch {
      setError('Could not load verification challenge. Please try again.');
    }
  }, []);

  const syncHistoryCounts = () => {
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
  };

  const pushMaskSnapshot = () => {
    const mask = maskCanvasRef.current;
    if (!mask || mask.width === 0) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, mask.width, mask.height);
    undoStackRef.current = [...undoStackRef.current.slice(-(MAX_MASK_HISTORY - 1)), snap];
    redoStackRef.current = [];
    syncHistoryCounts();
  };

  const handleUndo = () => {
    const mask = maskCanvasRef.current;
    if (!mask || undoStackRef.current.length === 0) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, mask.width, mask.height);
    redoStackRef.current = [...redoStackRef.current.slice(-(MAX_MASK_HISTORY - 1)), current];
    const prev = undoStackRef.current.pop()!;
    ctx.putImageData(prev, 0, 0);
    syncHistoryCounts();
  };

  const handleRedo = () => {
    const mask = maskCanvasRef.current;
    if (!mask || redoStackRef.current.length === 0) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, mask.width, mask.height);
    undoStackRef.current = [...undoStackRef.current.slice(-(MAX_MASK_HISTORY - 1)), current];
    const next = redoStackRef.current.pop()!;
    ctx.putImageData(next, 0, 0);
    syncHistoryCounts();
  };

  const handleClearMask = () => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    pushMaskSnapshot();
    ctx.clearRect(0, 0, mask.width, mask.height);
    setNotice('Mask cleared. Paint over shadows or click Auto-Mask.');
  };

  const handleAutoMaskNow = useCallback(
    (regionsOverride?: ShadowRegion[], sensOverride?: number) => {
      const src = sourceCanvasRef.current;
      const mask = maskCanvasRef.current;
      if (!src || !mask) return 0;
      pushMaskSnapshot();
      const pct = paintAutoDetectedShadowMask(
        src,
        mask,
        regionsOverride ?? analysis?.regions ?? [],
        sensOverride ?? sensitivity,
      );
      setHasResult(false);
      setNotice(
        pct > 0
          ? `Auto-detected ~${pct}% shadow area! Refine with Paint/Erase or click Remove Shadow.`
          : 'No strong shadows detected — increase Sensitivity or paint manually with the brush.',
      );
      return pct;
    },
    [analysis, sensitivity],
  );

  const handleFiles = useCallback(
    (files: File[]) => {
      if (!consentGiven) {
        setShowConsentModal(true);
        return;
      }
      const file = files[0];
      if (!file) return;
      setError(null);
      setNotice(null);
      setHasResult(false);
      setResultPreviewUrl('');
      setAnalysis(null);
      setExifInfo(null);
      setDeleteCountdown(null);

      if (!ALLOWED_MIMES.has(file.type)) {
        setError('Please upload a PNG, JPG, or WebP image.');
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" (${formatBytes(file.size)}) exceeds the ${MAX_MB} MB limit.`);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const scale = Math.min(1, MAX_WORK_DIM / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = w;
        srcCanvas.height = h;
        const sCtx = srcCanvas.getContext('2d');
        if (sCtx) sCtx.drawImage(img, 0, 0, w, h);
        sourceCanvasRef.current = srcCanvas;

        // Cache preview ONCE so pointer moves never re-encode JPEG
        setOriginalPreviewUrl(srcCanvas.toDataURL('image/jpeg', 0.9));
        setSourceFile(file);
        setImageDims({ w, h });
        undoStackRef.current = [];
        redoStackRef.current = [];
        syncHistoryCounts();

        window.requestAnimationFrame(() => {
          const mask = maskCanvasRef.current;
          if (mask) {
            mask.width = w;
            mask.height = h;
            const mCtx = mask.getContext('2d');
            if (mCtx) mCtx.clearRect(0, 0, w, h);
          }
          setNotice('Paint over the shadow area, or click "Auto-Mask" to detect shadows automatically.');
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setError('Could not load this image file. Please try another PNG, JPG, or WebP.');
      };
      img.src = objectUrl;
    },
    [consentGiven],
  );

  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = maskCanvasRef.current;
    if (!canvas) return { x: 0, y: 0, clientX: 0, clientY: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      clientX: e.clientX - rect.left,
      clientY: e.clientY - rect.top,
    };
  };

  const updateCursorDom = (x: number, y: number, visible: boolean) => {
    const el = cursorRef.current;
    if (!el) return;
    if (!visible) {
      el.style.opacity = '0';
      return;
    }
    el.style.opacity = '1';
    el.style.width = `${brushSize}px`;
    el.style.height = `${brushSize}px`;
    el.style.transform = `translate(${x - brushSize / 2}px, ${y - brushSize / 2}px)`;
  };

  const strokeSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;

    const rect = mask.getBoundingClientRect();
    const scale = mask.width / Math.max(1, rect.width);
    const pxWidth = Math.max(5, brushSize * scale);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = pxWidth;
    if (brushMode === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.92)';
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (hasResult) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    pushMaskSnapshot();
    drawingRef.current = true;
    lastPtRef.current = { x: pt.x, y: pt.y };
    updateCursorDom(pt.clientX, pt.clientY, true);
    strokeSegment({ x: pt.x, y: pt.y }, { x: pt.x + 0.01, y: pt.y + 0.01 });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    updateCursorDom(pt.clientX, pt.clientY, !hasResult);
    if (!drawingRef.current || !lastPtRef.current) return;
    strokeSegment(lastPtRef.current, { x: pt.x, y: pt.y });
    lastPtRef.current = { x: pt.x, y: pt.y };
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const renderResult = useCallback(
    (
      nextAnalysis: ShadowAnalysis | null,
      overrideMode?: RemovalMode,
      overrideLift?: number,
      overrideFeather?: number,
      overrideColorMatch?: number,
      overrideBright?: number,
      useRegionsFlag?: boolean,
    ) => {
      const src = sourceCanvasRef.current;
      const mask = maskCanvasRef.current;
      if (!src || !mask) return;

      const { canvas: lifted, liftPct } = renderShadowLiftedCanvas(
        src,
        mask,
        nextAnalysis?.regions ?? [],
        overrideMode ?? mode,
        overrideLift ?? liftStrength,
        overrideFeather ?? feather,
        overrideColorMatch ?? colorMatch,
        overrideBright ?? brightnessBoost,
        useRegionsFlag ?? autoDetect,
      );
      resultCanvasRef.current = lifted;
      setResultPreviewUrl(lifted.toDataURL('image/png'));
      setHasResult(true);
      return liftPct;
    },
    [autoDetect, brightnessBoost, colorMatch, feather, liftStrength, mode],
  );

  // Instant debounced live re-render when user tweaks mode/sliders while viewing result
  useEffect(() => {
    if (!hasResult) return;
    const timer = window.setTimeout(() => {
      renderResult(analysis);
    }, 45);
    return () => window.clearTimeout(timer);
  }, [analysis, autoDetect, brightnessBoost, colorMatch, feather, hasResult, liftStrength, mode, renderResult]);

  // Preset helper switching mode + optimal lighting parameters
  const selectMode = (nextMode: RemovalMode) => {
    setMode(nextMode);
    if (nextMode === 'document') {
      setLiftStrength(95);
      setColorMatch(80);
      setBrightnessBoost(10);
      setFeather(10);
    } else if (nextMode === 'hard') {
      setLiftStrength(88);
      setColorMatch(75);
      setBrightnessBoost(4);
      setFeather(14);
    } else {
      setLiftStrength(72);
      setColorMatch(55);
      setBrightnessBoost(2);
      setFeather(20);
    }
  };

  // Run fast instant shadow removal right on the device (also used if user clicks Instant Clean)
  const handleInstantRemove = () => {
    const src = sourceCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!src || !mask) return;
    setError(null);

    if (mode !== 'document' && !maskHasAnyPaint(mask)) {
      const pct = paintAutoDetectedShadowMask(src, mask, analysis?.regions ?? [], sensitivity);
      if (pct === 0) {
        setError('Could not detect clear shadows automatically. Paint over the shadow with the brush and try again.');
        return;
      }
    }

    setTaskProgress('Removing shadow...', 60);
    const liftPct = renderResult(analysis) ?? 0;
    setSplitPos(50);
    setExifInfo('EXIF-free Canvas output');
    setNotice(
      mode === 'document'
        ? `Page illumination normalized (avg lift ${liftPct}%). Drag Before/After or adjust sliders.`
        : `Shadow lifted cleanly (avg lift ${liftPct}%). Drag Before/After to compare or tweak Shadow Lift / Color Match.`,
    );
    completeTaskProgress('Shadow removed!');
  };

  const executeRemoveShadow = async (captchaPayload?: { captchaId: string; captchaAnswer: string }) => {
    if (!sourceFile || !sourceCanvasRef.current || !maskCanvasRef.current) return;
    if (!consentGiven) {
      setShowConsentModal(true);
      return;
    }

    let painted = maskHasAnyPaint(maskCanvasRef.current);
    // In local-only modes (or if user didn't paint and autoDetect is off)
    if (!autoDetect && !painted && mode !== 'document') {
      setError('Paint over the shadow area first, or turn on Auto-Detect.');
      return;
    }

    if (captchaRequired && !captchaPayload) {
      await loadCaptchaChallenge();
      return;
    }

    setError(null);
    setNotice(null);
    setIsProcessing(true);
    setTaskProgress('Stripping EXIF & running AI shadow analysis...', 30);

    const abortController = new AbortController();
    const fetchTimer = window.setTimeout(() => abortController.abort(), 16_000);

    try {
      const imageBase64 = buildAnalysisDataUrl(sourceCanvasRef.current, sourceFile.type);
      const maskBase64 = painted ? buildBinaryMaskPng(maskCanvasRef.current) : undefined;

      const res = await fetch('/api/ai/shadow-remover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortController.signal,
        body: JSON.stringify({
          imageBase64,
          mimeType: sourceFile.type,
          maskBase64: maskBase64 || undefined,
          autoDetect,
          ...(captchaPayload ?? {}),
        }),
      });
      window.clearTimeout(fetchTimer);

      const data = await res.json().catch(() => ({}));

      if (res.status === 403 && data?.captchaRequired) {
        setCaptchaRequired(true);
        setShowCaptchaModal(false);
        await loadCaptchaChallenge();
        completeTaskProgress('Verification required');
        return;
      }

      if (!res.ok) {
        // Never silently mask upstream errors — show clear message + offer instant local engine button
        setError(typeof data?.error === 'string' ? data.error : 'AI shadow analysis is temporarily unavailable.');
        completeTaskProgress('AI unavailable');
        return;
      }

      if (typeof data.freeUsesRemaining === 'number') setFreeUsesRemaining(data.freeUsesRemaining);
      if (typeof data.captchaRequired === 'boolean') setCaptchaRequired(data.captchaRequired);
      if (typeof data.autoDeleteSeconds === 'number') setDeleteCountdown(data.autoDeleteSeconds);
      if (data.exifStripped) {
        const saved = typeof data.metadataBytesStripped === 'number' ? data.metadataBytesStripped : 0;
        setExifInfo(saved > 0 ? `EXIF stripped (${formatBytes(saved)} removed)` : 'EXIF-free output');
      }

      const nextAnalysis: ShadowAnalysis = data.analysis ?? {
        regions: [],
        recommendedLift: liftStrength,
        recommendedFeather: feather,
        warmthShift: 0,
        summary: 'AI analysis complete.',
      };

      setAnalysis(nextAnalysis);

      // If the user didn't paint a mask and isn't in Document mode, auto-build a crisp pixel mask using Gemini regions + local CV!
      if (!painted && mode !== 'document') {
        paintAutoDetectedShadowMask(
          sourceCanvasRef.current,
          maskCanvasRef.current,
          nextAnalysis.regions,
          sensitivity,
        );
        painted = true;
      }

      const targetLift = Math.max(liftStrength, Math.min(96, nextAnalysis.recommendedLift + 15));
      setLiftStrength(targetLift);
      setTaskProgress('Matching surrounding lighting & removing shadow...', 80);

      renderResult(
        nextAnalysis,
        mode,
        targetLift,
        feather,
        colorMatch,
        brightnessBoost,
        autoDetect,
      );

      setNotice(
        `${nextAnalysis.summary} Drag the Before/After bar or tweak Shadow Lift / Color Match to fine-tune.`,
      );
      completeTaskProgress('Shadow removed!');
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setError(
        isTimeout
          ? 'AI took too long to respond. Tap "Remove Shadow" for instant shadow removal on your device.'
          : 'Connection error with AI service. Tap "Remove Shadow" for instant shadow removal on your device.',
      );
      completeTaskProgress(isTimeout ? 'Timed out' : 'Connection error');
    } finally {
      window.clearTimeout(fetchTimer);
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    const out = resultCanvasRef.current;
    if (!out || !sourceFile) return;
    const ext = sourceFile.type === 'image/png' ? 'png' : sourceFile.type === 'image/webp' ? 'webp' : 'jpg';
    const outMime =
      sourceFile.type === 'image/png'
        ? 'image/png'
        : sourceFile.type === 'image/webp'
        ? 'image/webp'
        : 'image/jpeg';
    const baseName = sourceFile.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-') || 'image';

    out.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${baseName}-shadow-free.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        completeTaskProgress('Downloaded EXIF-free image!');
      },
      outMime,
      0.93,
    );
  };

  const handleResetImage = () => {
    setSourceFile(null);
    setImageDims(null);
    setOriginalPreviewUrl('');
    setResultPreviewUrl('');
    setHasResult(false);
    setAnalysis(null);
    setError(null);
    setNotice(null);
    setExifInfo(null);
    setDeleteCountdown(null);
    sourceCanvasRef.current = null;
    resultCanvasRef.current = null;
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryCounts();
  };

  const updateSplitFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = clamp(((clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100);
    setSplitPos(pct);
  };

  return (
    <div className="space-y-3.5">
      {/* First-Use Privacy Consent Modal */}
      {showConsentModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sr-consent-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-violet-400/50 bg-white dark:bg-[#0D1424] p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-md">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="sr-consent-title" className="text-base font-extrabold text-slate-900 dark:text-white">
                  Privacy &amp; AI Processing Consent
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Shown once before first use</p>
              </div>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              <li>• AI shadow detection uses server-side Gemini analysis paired with instant illumination matching.</li>
              <li>• Processing happens strictly in memory with <strong>zero disk storage</strong>.</li>
              <li>• EXIF metadata (camera/GPS) is stripped before analysis and from your download.</li>
              <li>• Server memory buffers are wiped immediately and cleared within <strong>60 seconds</strong>.</li>
              <li>• First 3 AI runs are free without checks; then a quick verification question appears.</li>
            </ul>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              By continuing, you agree to our{' '}
              <Link to="/privacy" className="underline text-violet-600 dark:text-fuchsia-300 font-semibold">
                Privacy Policy
              </Link>
              .
            </p>

            <button
              type="button"
              onClick={() => {
                saveConsent();
                setConsentGiven(true);
                setShowConsentModal(false);
              }}
              className="btn-3d-violet w-full rounded-xl py-2.5 text-sm font-extrabold cursor-pointer"
            >
              I Understand &amp; Continue
            </button>
          </div>
        </div>
      )}

      {/* CAPTCHA Modal */}
      {showCaptchaModal && captchaChallenge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sr-captcha-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/50 bg-white dark:bg-[#0D1424] p-5 shadow-2xl space-y-4">
            <h2 id="sr-captcha-title" className="text-base font-extrabold text-slate-900 dark:text-white">
              Quick Verification
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              You have used your 3 free AI analyses. Solve this quick check to continue:
            </p>
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] py-3 text-center text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {captchaChallenge.question}
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={captchaAnswer}
              onChange={(e) => setCaptchaAnswer(e.target.value)}
              placeholder="Enter answer"
              className="w-full rounded-xl border border-slate-300 dark:border-[#24324E] bg-white dark:bg-[#0A101D] px-3 py-2 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCaptchaModal(false)}
                className="btn-3d-secondary flex-1 rounded-xl py-2 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!captchaAnswer.trim()}
                onClick={() => {
                  setShowCaptchaModal(false);
                  void executeRemoveShadow({
                    captchaId: captchaChallenge.id,
                    captchaAnswer: captchaAnswer.trim(),
                  });
                }}
                className="btn-3d-primary flex-1 rounded-xl py-2 text-xs font-extrabold cursor-pointer disabled:opacity-45"
              >
                Verify &amp; Run
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy & Status Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-300/60 dark:border-fuchsia-500/35 bg-violet-50/90 dark:bg-violet-950/35 px-3.5 py-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-violet-900 dark:text-fuchsia-200">
          <span>🤖 AI-powered · Your file deleted in 60s</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-violet-700/85 dark:text-fuchsia-200/80 tabular-nums">
          {deleteCountdown !== null && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-emerald-700 dark:text-emerald-300 font-bold">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              {deleteCountdown > 0 ? `Auto-delete in ${deleteCountdown}s` : 'Cleared from memory'}
            </span>
          )}
          <span>Free AI left: {freeUsesRemaining}/3</span>
        </div>
      </div>

      {/* Upload Zone */}
      {!sourceFile && (
        <FileDropzone
          accept="image/jpeg,image/png,image/webp"
          maxSizeMB={MAX_MB}
          onFiles={handleFiles}
          label="Drop a photo or shadowed document here"
          hint={`JPG, PNG, or WebP · Max ${MAX_MB} MB · EXIF stripped · Auto-deleted in 60s`}
        />
      )}

      {error && (
        <div className="space-y-2">
          <StatusBanner variant="error">{error}</StatusBanner>
          {sourceFile && (
            <button
              type="button"
              onClick={handleInstantRemove}
              className="btn-3d-primary rounded-xl px-4 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              Instant Fix (On Device)
            </button>
          )}
        </div>
      )}

      {notice && !error && <StatusBanner variant="success">{notice}</StatusBanner>}

      {/* Active Studio Workspace */}
      {sourceFile && imageDims && (
        <div className="space-y-3">
          {/* Mode Selector Pills (Hard Shadow / Balanced / Document Page) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => selectMode('hard')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                  mode === 'hard' ? 'btn-3d-violet' : 'btn-3d-secondary'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Hard Shadow
              </button>
              <button
                type="button"
                onClick={() => selectMode('balanced')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                  mode === 'balanced' ? 'btn-3d-sky' : 'btn-3d-secondary'
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                Portrait / Soft
              </button>
              <button
                type="button"
                onClick={() => selectMode('document')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                  mode === 'document' ? 'btn-3d-amber' : 'btn-3d-secondary'
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                Document / Paper
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetImage}
              className="btn-3d-sky inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Change
            </button>
          </div>

          {/* Mask Editing Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/90 dark:bg-[#0A101D] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setHasResult(false);
                  setBrushMode('paint');
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer ${
                  brushMode === 'paint' && !hasResult ? 'btn-3d-violet' : 'btn-3d-secondary'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" aria-hidden="true" />
                Mask
              </button>
              <button
                type="button"
                onClick={() => {
                  setHasResult(false);
                  setBrushMode('erase');
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer ${
                  brushMode === 'erase' && !hasResult ? 'btn-3d-amber' : 'btn-3d-secondary'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                Erase
              </button>
              <button
                type="button"
                onClick={() => handleAutoMaskNow()}
                className="btn-3d-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
                title="Add auto-detected dark shadow pixels on top of your painted mask"
              >
                <ScanSearch className="w-3.5 h-3.5" aria-hidden="true" />
                + Auto-Mask
              </button>
              <button
                type="button"
                disabled={undoCount === 0}
                onClick={handleUndo}
                className="btn-3d-amber inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold cursor-pointer disabled:opacity-40"
                title="Undo stroke"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={redoCount === 0}
                onClick={handleRedo}
                className="btn-3d-sky inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold cursor-pointer disabled:opacity-40"
                title="Redo stroke"
              >
                <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleClearMask}
                className="btn-3d-rose inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold cursor-pointer"
                title="Clear mask"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
                className="h-4 w-4 accent-violet-600 rounded"
              />
              AI Auto-Detect
            </label>
          </div>

          {/* Interactive Mask Canvas / Live Drag Before-After Viewport */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-300 dark:border-[#24324E] bg-[#0B1120] flex items-center justify-center p-2">
            <div
              ref={stageRef}
              onPointerDown={(e) => {
                if (!hasResult || !showOriginalSplit) return;
                draggingSplitRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateSplitFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!draggingSplitRef.current) return;
                updateSplitFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                draggingSplitRef.current = false;
              }}
              className={`relative inline-block max-w-full select-none ${
                hasResult && showOriginalSplit ? 'cursor-ew-resize touch-none' : ''
              }`}
              style={{ maxHeight: '60vh' }}
            >
              {originalPreviewUrl && (
                <img
                  src={originalPreviewUrl}
                  alt="Uploaded preview"
                  draggable={false}
                  className="block max-h-[58vh] w-auto max-w-full rounded-lg object-contain pointer-events-none"
                />
              )}

              {/* Mask Canvas (kept mounted when viewing result so strokes persist for live sliders & Adjust Mask) */}
              <canvas
                ref={maskCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={() => {
                  handlePointerUp();
                  updateCursorDom(0, 0, false);
                }}
                className={`absolute inset-0 h-full w-full rounded-lg opacity-55 touch-none cursor-crosshair ${
                  hasResult ? 'hidden' : ''
                }`}
              />

              {/* Zero-re-render DOM Brush Cursor Ring */}
              <div
                ref={cursorRef}
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 left-0 rounded-full border-2 ${
                  brushMode === 'erase' ? 'border-amber-300' : 'border-fuchsia-300'
                }`}
                style={{
                  opacity: 0,
                  backgroundColor: brushMode === 'erase' ? 'rgba(251,191,36,0.14)' : 'rgba(217,70,239,0.16)',
                }}
              />

              {/* AI-Detected Bounding Regions */}
              {autoDetect && analysis && analysis.regions.length > 0 && !hasResult && (
                <div className="pointer-events-none absolute inset-0">
                  {analysis.regions.map((r, i) => (
                    <div
                      key={i}
                      className="absolute border-2 border-dashed border-cyan-300/90 bg-cyan-400/10 rounded-md"
                      style={{
                        left: `${r.x / 10}%`,
                        top: `${r.y / 10}%`,
                        width: `${r.w / 10}%`,
                        height: `${r.h / 10}%`,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Before / After Comparison */}
              {hasResult && resultPreviewUrl && (
                <>
                  <img
                    src={resultPreviewUrl}
                    alt="Shadow-removed preview"
                    draggable={false}
                    className="absolute inset-0 h-full w-full rounded-lg object-contain pointer-events-none"
                    style={
                      showOriginalSplit
                        ? { clipPath: `inset(0 0 0 ${splitPos}%)` }
                        : undefined
                    }
                  />
                  {showOriginalSplit && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_10px_rgba(0,0,0,0.85)]"
                      style={{ left: `${splitPos}%` }}
                    >
                      <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full border-2 border-white bg-violet-600/95 shadow-lg flex items-center justify-center text-[10px] font-extrabold text-white">
                        ↔
                      </div>
                      <span className="absolute top-2 -left-12 rounded bg-slate-900/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        Before
                      </span>
                      <span className="absolute top-2 left-2 rounded bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        After
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Control Sliders */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-3">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Brush</span>
                <span className="tabular-nums text-violet-600 dark:text-fuchsia-300">{brushSize} px</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-fuchsia-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Shadow Lift</span>
                <span className="tabular-nums text-emerald-600 dark:text-emerald-300">{liftStrength}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={liftStrength}
                onChange={(e) => setLiftStrength(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Color Match</span>
                <span className="tabular-nums text-cyan-600 dark:text-cyan-300">{colorMatch}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={colorMatch}
                onChange={(e) => setColorMatch(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Edge Blend</span>
                <span className="tabular-nums text-sky-600 dark:text-sky-300">{feather}</span>
              </div>
              <input
                type="range"
                min={2}
                max={40}
                value={feather}
                onChange={(e) => setFeather(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </label>

            <label className="space-y-1 col-span-2 lg:col-span-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>{hasResult ? 'Brightness' : 'Auto Sensitivity'}</span>
                <span className="tabular-nums text-amber-600 dark:text-amber-300">
                  {hasResult ? (brightnessBoost > 0 ? `+${brightnessBoost}` : brightnessBoost) : `${sensitivity}%`}
                </span>
              </div>
              {hasResult ? (
                <input
                  type="range"
                  min={-20}
                  max={40}
                  value={brightnessBoost}
                  onChange={(e) => setBrightnessBoost(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              ) : (
                <input
                  type="range"
                  min={15}
                  max={95}
                  value={sensitivity}
                  onChange={(e) => setSensitivity(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              )}
            </label>
          </div>

          {/* Primary Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleInstantRemove}
                className="btn-3d-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Remove Shadow
              </button>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void executeRemoveShadow()}
                className="btn-3d-violet inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ScanSearch className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {isProcessing ? 'Analyzing...' : 'AI Detect & Remove'}
              </button>

              {hasResult && (
                <>
                  <button
                    type="button"
                    onClick={() => setHasResult(false)}
                    className="btn-3d-amber inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-extrabold cursor-pointer"
                  >
                    <Paintbrush className="w-3.5 h-3.5" aria-hidden="true" />
                    Adjust Mask
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOriginalSplit((v) => !v)}
                    className="btn-3d-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    {showOriginalSplit ? 'Full After' : 'Compare'}
                  </button>
                </>
              )}
            </div>

            {hasResult && (
              <div className="flex items-center gap-2">
                {exifInfo && (
                  <span className="hidden sm:inline text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                    {exifInfo}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleDownload}
                  className="btn-3d-sky inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Download
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ShadowRemover() {
  const tool = getToolBySlug('shadow-remover');

  useEffect(() => {
    if (!tool) return;
    applySeo({
      title: tool.metaTitle,
      description: tool.metaDescription,
      canonicalPath: '/tools/shadow-remover',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: tool.name,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'All',
        description: tool.metaDescription,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    });
  }, [tool]);

  if (!tool) return <NotFoundPage />;

  return (
    <ToolPageShell tool={tool}>
      <ShadowRemoverWorkspace />
    </ToolPageShell>
  );
}

export default ShadowRemover;
