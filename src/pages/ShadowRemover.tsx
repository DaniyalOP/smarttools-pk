import {
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  Paintbrush,
  Redo2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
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
const MAX_WORK_DIM = 1800;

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
    // Ignore storage quota issues safely
  }
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Downscales an image strictly for API lighting analysis (keeps uploads fast
 * and avoids sending huge raw camera files while preserving user privacy).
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
    // Source mask strokes are painted opaque violet/magenta; non-black pixels become pure white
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
    if (d[i] > 10) return true;
  }
  return false;
}

/**
 * Applies smooth illumination-ratio / shadow-lift correction guided by the user's
 * painted mask and optional AI-detected shadow regions. Runs 100% in memory on Canvas.
 */
function renderShadowLiftedCanvas(
  sourceCanvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement,
  regions: ShadowRegion[],
  strengthPct: number,
  featherPx: number,
  warmthShift: number,
  useRegions: boolean,
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;

  // Build combined soft alpha mask (user brush + optional auto-detected shadow regions)
  const rawMask = document.createElement('canvas');
  rawMask.width = w;
  rawMask.height = h;
  const rawCtx = rawMask.getContext('2d');
  if (!rawCtx) return sourceCanvas;

  rawCtx.clearRect(0, 0, w, h);
  if (maskHasAnyPaint(maskCanvas)) {
    rawCtx.drawImage(maskCanvas, 0, 0, w, h);
  }

  if (useRegions && regions.length > 0) {
    for (const r of regions) {
      const rx = (r.x / 1000) * w;
      const ry = (r.y / 1000) * h;
      const rw = (r.w / 1000) * w;
      const rh = (r.h / 1000) * h;
      const cx = rx + rw / 2;
      const cy = ry + rh / 2;
      const radX = Math.max(8, rw * 0.56);
      const radY = Math.max(8, rh * 0.56);
      rawCtx.save();
      rawCtx.translate(cx, cy);
      rawCtx.scale(radX, radY);
      const grad = rawCtx.createRadialGradient(0, 0, 0.25, 0, 0, 1);
      const alpha = Math.max(0.35, Math.min(1, r.intensity));
      grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
      grad.addColorStop(0.75, `rgba(255,255,255,${alpha * 0.72})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      rawCtx.fillStyle = grad;
      rawCtx.beginPath();
      rawCtx.arc(0, 0, 1, 0, Math.PI * 2);
      rawCtx.fill();
      rawCtx.restore();
    }
  }

  const softMask = document.createElement('canvas');
  softMask.width = w;
  softMask.height = h;
  const softCtx = softMask.getContext('2d');
  if (!softCtx) return sourceCanvas;
  const blurScale = Math.max(2, Math.round((featherPx / 1000) * Math.max(w, h) * 1.4));
  softCtx.filter = `blur(${Math.min(48, blurScale)}px)`;
  softCtx.drawImage(rawMask, 0, 0);
  softCtx.filter = 'none';

  const srcCtx = sourceCanvas.getContext('2d');
  if (!srcCtx) return sourceCanvas;
  const srcImg = srcCtx.getImageData(0, 0, w, h);
  const maskData = softCtx.getImageData(0, 0, w, h).data;
  const sd = srcImg.data;

  // Estimate bright lit reference luminance just outside the masked region (or 85th percentile)
  let litLumSum = 0;
  let litCount = 0;
  let shadowLumSum = 0;
  let shadowCount = 0;
  for (let i = 0; i < sd.length; i += 16) {
    const lum = 0.2126 * sd[i] + 0.7152 * sd[i + 1] + 0.0722 * sd[i + 2];
    const m = maskData[i + 3] / 255;
    if (m < 0.08 && lum > 25) {
      litLumSum += lum;
      litCount += 1;
    } else if (m > 0.45) {
      shadowLumSum += lum;
      shadowCount += 1;
    }
  }

  const avgLit = litCount > 30 ? litLumSum / litCount : 178;
  const avgShadow = shadowCount > 20 ? shadowLumSum / shadowCount : avgLit * 0.55;
  const ratio = avgShadow > 8 ? Math.min(2.6, Math.max(1.12, avgLit / avgShadow)) : 1.8;
  const strength = Math.max(0.05, Math.min(1, strengthPct / 100));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return sourceCanvas;
  const outImg = outCtx.createImageData(w, h);
  const od = outImg.data;

  // Subtle ambient shadow warmth compensation (counteracts cool blue cast inside outdoor shadows)
  const rBias = warmthShift * 0.65;
  const bBias = -warmthShift * 0.55;

  for (let i = 0; i < sd.length; i += 4) {
    const a = sd[i + 3];
    const m = maskData[i + 3] / 255;
    if (m <= 0.004 || a === 0) {
      od[i] = sd[i];
      od[i + 1] = sd[i + 1];
      od[i + 2] = sd[i + 2];
      od[i + 3] = a;
      continue;
    }

    const r = sd[i];
    const g = sd[i + 1];
    const b = sd[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    // Weight lift strongest on genuinely darker pixels so highlights never clip white
    const shadowWeight = Math.max(0, Math.min(1, 1 - Math.pow(lum / Math.max(120, avgLit * 1.15), 1.45)));
    const effectiveLift = m * strength * shadowWeight;

    // Smooth gamma + gain exposure lift preserving hue ratios
    const gamma = Math.max(0.45, 1 - effectiveLift * 0.42);
    const gain = 1 + effectiveLift * (ratio - 1) * 0.72;

    const nr = Math.pow(r / 255, gamma) * 255 * Math.min(1.85, gain) + rBias * effectiveLift;
    const ng = Math.pow(g / 255, gamma) * 255 * Math.min(1.85, gain);
    const nb = Math.pow(b / 255, gamma) * 255 * Math.min(1.85, gain) + bBias * effectiveLift;

    // Soft shoulder roll-off near 255 to avoid harsh clipped patches
    const blend = Math.min(1, m * (0.45 + 0.55 * strength));
    od[i] = clampByte(r + (nr - r) * blend);
    od[i + 1] = clampByte(g + (ng - g) * blend);
    od[i + 2] = clampByte(b + (nb - b) * blend);
    od[i + 3] = a;
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export function ShadowRemoverWorkspace() {
  const { setTaskProgress, completeTaskProgress } = useProgress();

  const [consentGiven, setConsentGiven] = useState<boolean>(() => readConsent());
  const [showConsentModal, setShowConsentModal] = useState<boolean>(() => !readConsent());

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [imageDims, setImageDims] = useState<{ w: number; h: number } | null>(null);
  const [brushSize, setBrushSize] = useState<number>(36);
  const [brushMode, setBrushMode] = useState<'paint' | 'erase'>('paint');
  const [autoDetect, setAutoDetect] = useState<boolean>(true);
  const [liftStrength, setLiftStrength] = useState<number>(60);
  const [feather, setFeather] = useState<number>(18);
  const [warmth, setWarmth] = useState<number>(2);

  const [undoCount, setUndoCount] = useState<number>(0);
  const [redoCount, setRedoCount] = useState<number>(0);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [hasResult, setHasResult] = useState<boolean>(false);
  const [resultPreviewUrl, setResultPreviewUrl] = useState<string>('');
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
  const previewWrapRef = useRef<HTMLDivElement | null>(null);

  const drawingRef = useRef<boolean>(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const redoStackRef = useRef<ImageData[]>([]);

  // Fetch current AI availability & free use allowance (no key exposed)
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

  // Countdown timer displaying server memory auto-delete window (60s)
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
    if (!mask) return;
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
  };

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
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.9)';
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
    setCursorPos({ x: pt.clientX, y: pt.clientY });
    strokeSegment({ x: pt.x, y: pt.y }, { x: pt.x + 0.01, y: pt.y + 0.01 });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    setCursorPos({ x: pt.clientX, y: pt.clientY });
    if (!drawingRef.current || !lastPtRef.current) return;
    strokeSegment(lastPtRef.current, { x: pt.x, y: pt.y });
    lastPtRef.current = { x: pt.x, y: pt.y };
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const applyShadowRemovalToPreview = useCallback(
    (
      nextAnalysis: ShadowAnalysis | null,
      overrideLift?: number,
      overrideFeather?: number,
      overrideWarmth?: number,
      useRegionsFlag?: boolean,
    ) => {
      const src = sourceCanvasRef.current;
      const mask = maskCanvasRef.current;
      if (!src || !mask) return;

      const regions = nextAnalysis?.regions ?? [];
      const lift = overrideLift ?? liftStrength;
      const feath = overrideFeather ?? feather;
      const warm = overrideWarmth ?? warmth;
      const applyRegions = useRegionsFlag ?? autoDetect;

      const lifted = renderShadowLiftedCanvas(src, mask, regions, lift, feath, warm, applyRegions);
      resultCanvasRef.current = lifted;
      setResultPreviewUrl(lifted.toDataURL('image/png'));
      setHasResult(true);
      setSplitPos(50);
    },
    [autoDetect, feather, liftStrength, warmth],
  );

  // Live debounced re-render when user adjusts sliders after result is generated
  useEffect(() => {
    if (!hasResult) return;
    const timer = window.setTimeout(() => {
      const src = sourceCanvasRef.current;
      const mask = maskCanvasRef.current;
      if (!src || !mask) return;
      const lifted = renderShadowLiftedCanvas(
        src,
        mask,
        analysis?.regions ?? [],
        liftStrength,
        feather,
        warmth,
        autoDetect,
      );
      resultCanvasRef.current = lifted;
      setResultPreviewUrl(lifted.toDataURL('image/png'));
    }, 60);
    return () => window.clearTimeout(timer);
  }, [analysis, autoDetect, feather, hasResult, liftStrength, warmth]);

  const executeRemoveShadow = async (captchaPayload?: { captchaId: string; captchaAnswer: string }) => {
    if (!sourceFile || !sourceCanvasRef.current || !maskCanvasRef.current) return;
    if (!consentGiven) {
      setShowConsentModal(true);
      return;
    }

    const painted = maskHasAnyPaint(maskCanvasRef.current);
    if (!autoDetect && !painted) {
      setError('Paint over a shadow area first, or turn on Auto-Detect.');
      return;
    }

    if (captchaRequired && !captchaPayload) {
      await loadCaptchaChallenge();
      return;
    }

    setError(null);
    setNotice(null);
    setIsProcessing(true);
    setTaskProgress('Stripping EXIF & analyzing shadows...', 30);

    try {
      const imageBase64 = buildAnalysisDataUrl(sourceCanvasRef.current, sourceFile.type);
      const maskBase64 = painted ? buildBinaryMaskPng(maskCanvasRef.current) : undefined;

      const res = await fetch('/api/ai/shadow-remover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: sourceFile.type,
          maskBase64: maskBase64 || undefined,
          autoDetect,
          ...(captchaPayload ?? {}),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 403 && data?.captchaRequired) {
        setCaptchaRequired(true);
        setShowCaptchaModal(false);
        await loadCaptchaChallenge();
        completeTaskProgress('Verification required');
        return;
      }

      if (!res.ok) {
        setError(typeof data?.error === 'string' ? data.error : 'Unable to process this image right now.');
        completeTaskProgress('Request failed');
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
        warmthShift: warmth,
        summary: 'Lighting analysis complete.',
      };

      setAnalysis(nextAnalysis);
      setLiftStrength(nextAnalysis.recommendedLift);
      setFeather(nextAnalysis.recommendedFeather);
      setWarmth(nextAnalysis.warmthShift);
      setTaskProgress('Blending shadow lighting...', 78);

      applyShadowRemovalToPreview(
        nextAnalysis,
        nextAnalysis.recommendedLift,
        nextAnalysis.recommendedFeather,
        nextAnalysis.warmthShift,
        autoDetect,
      );

      setNotice(
        `${nextAnalysis.summary} Found ${nextAnalysis.regions.length} shadow region${
          nextAnalysis.regions.length === 1 ? '' : 's'
        }. Adjust sliders or mask anytime.`,
      );
      completeTaskProgress('Shadow removal ready!');
    } catch {
      setError('Connection error. Please try again.');
      completeTaskProgress('Connection error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyLocalMaskOnly = () => {
    if (!maskCanvasRef.current || !maskHasAnyPaint(maskCanvasRef.current)) {
      setError('Paint over the shadow area first to apply local shadow lifting.');
      return;
    }
    setError(null);
    applyShadowRemovalToPreview(null, liftStrength, feather, warmth, false);
    setExifInfo('EXIF-free Canvas output');
    setNotice('Applied local mask lighting lift directly in your browser (no AI call).');
  };

  const handleDownload = () => {
    const out = resultCanvasRef.current;
    if (!out || !sourceFile) return;
    const ext = sourceFile.type === 'image/png' ? 'png' : sourceFile.type === 'image/webp' ? 'webp' : 'jpg';
    const outMime = sourceFile.type === 'image/png' ? 'image/png' : sourceFile.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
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
      0.92,
    );
  };

  const handleResetImage = () => {
    setSourceFile(null);
    setImageDims(null);
    setHasResult(false);
    setResultPreviewUrl('');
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

  // Lightweight preview URL for the original canvas
  const originalPreviewUrl = sourceCanvasRef.current ? sourceCanvasRef.current.toDataURL('image/jpeg', 0.85) : '';

  return (
    <div className="space-y-4">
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
              <li>• Images are analyzed with free-tier Gemini shadow analysis (no paid image regeneration).</li>
              <li>• Processing happens strictly in memory with <strong>zero disk storage</strong>.</li>
              <li>• Camera/GPS EXIF metadata is stripped before analysis and from your download.</li>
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

      {/* CAPTCHA Modal (enforced server-side after 3 free uses) */}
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

      {/* Top Badge */}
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

      {/* Upload Zone (collapses out of the way once image loads) */}
      {!sourceFile && (
        <FileDropzone
          accept="image/jpeg,image/png,image/webp"
          maxSizeMB={MAX_MB}
          onFiles={handleFiles}
          label="Drop a photo with shadows here or click to browse"
          hint={`JPG, PNG, or WebP · Max ${MAX_MB} MB · EXIF stripped · Auto-deleted in 60s`}
        />
      )}

      {error && (
        <div className="space-y-2">
          <StatusBanner variant="error">{error}</StatusBanner>
          {sourceFile && !hasResult && (
            <button
              type="button"
              onClick={handleApplyLocalMaskOnly}
              className="btn-3d-sky rounded-xl px-4 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              Apply Painted Mask Locally Instead
            </button>
          )}
        </div>
      )}

      {notice && !error && <StatusBanner variant="success">{notice}</StatusBanner>}

      {/* Active Studio Workspace */}
      {sourceFile && imageDims && (
        <div className="space-y-3">
          {/* Compact Top Toolbar */}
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
                disabled={undoCount === 0}
                onClick={handleUndo}
                className="btn-3d-amber inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer disabled:opacity-40"
                title="Undo stroke"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                disabled={redoCount === 0}
                onClick={handleRedo}
                className="btn-3d-sky inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer disabled:opacity-40"
                title="Redo stroke"
              >
                <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Redo</span>
              </button>
              <button
                type="button"
                onClick={handleClearMask}
                className="btn-3d-rose inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
                title="Clear mask"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoDetect}
                  onChange={(e) => setAutoDetect(e.target.checked)}
                  className="h-4 w-4 accent-violet-600 rounded"
                />
                Auto-Detect
              </label>
              <button
                type="button"
                onClick={handleResetImage}
                className="btn-3d-sky inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Change
              </button>
            </div>
          </div>

          {/* Interactive Mask Canvas / Before-After Preview Stage */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-300 dark:border-[#24324E] bg-[#0B1120] flex items-center justify-center p-2">
            <div
              ref={previewWrapRef}
              className="relative inline-block max-w-full select-none"
              style={{ maxHeight: '60vh' }}
            >
              {/* Base Image */}
              <img
                src={originalPreviewUrl}
                alt="Uploaded preview"
                draggable={false}
                className="block max-h-[58vh] w-auto max-w-full rounded-lg object-contain pointer-events-none"
              />

              {/* Painted Mask Canvas Overlay (kept mounted so strokes persist during live preview & Adjust Mask) */}
              <canvas
                ref={maskCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={() => {
                  handlePointerUp();
                  setCursorPos(null);
                }}
                className={`absolute inset-0 h-full w-full rounded-lg opacity-55 touch-none cursor-crosshair ${
                  hasResult ? 'hidden' : ''
                }`}
              />

              {/* Live Brush Cursor Ring */}
              {!hasResult && cursorPos && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute rounded-full border-2 ${
                    brushMode === 'erase' ? 'border-amber-300' : 'border-fuchsia-300'
                  }`}
                  style={{
                    width: brushSize,
                    height: brushSize,
                    left: cursorPos.x - brushSize / 2,
                    top: cursorPos.y - brushSize / 2,
                    backgroundColor: brushMode === 'erase' ? 'rgba(251,191,36,0.12)' : 'rgba(217,70,239,0.14)',
                  }}
                />
              )}

              {/* AI-Detected Shadow Region Overlays */}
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

              {/* Before / After Comparison Overlay */}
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
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.8)]"
                      style={{ left: `${splitPos}%` }}
                    >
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

          {/* Sliders (Compact 1-row grid on tablet/desktop) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-3">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Brush Size</span>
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
                max={95}
                value={liftStrength}
                onChange={(e) => setLiftStrength(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Edge Feather</span>
                <span className="tabular-nums text-sky-600 dark:text-sky-300">{feather}</span>
              </div>
              <input
                type="range"
                min={5}
                max={45}
                value={feather}
                onChange={(e) => setFeather(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Warmth Balance</span>
                <span className="tabular-nums text-amber-600 dark:text-amber-300">
                  {warmth > 0 ? `+${warmth}` : warmth}
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={20}
                value={warmth}
                onChange={(e) => setWarmth(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>
          </div>

          {/* Split Slider when viewing result */}
          {hasResult && showOriginalSplit && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] px-3 py-2">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">Before / After</span>
              <input
                type="range"
                min={0}
                max={100}
                value={splitPos}
                onChange={(e) => setSplitPos(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </div>
          )}

          {/* Primary Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void executeRemoveShadow()}
                className="btn-3d-violet inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                {isProcessing ? 'Analyzing Shadows...' : 'Remove Shadow'}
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
                  className="btn-3d-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold cursor-pointer"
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
