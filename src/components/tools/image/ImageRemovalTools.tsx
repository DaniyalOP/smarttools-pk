import { ChevronDown, Download, Eraser, Paintbrush, RotateCcw, Sparkles, Undo2, Upload, Wand2 } from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useProgress } from '../../../context/ProgressContext';
import { formatBytes, triggerBlobDownload } from '../../../utils/format';
import { canvasToBlob, loadImageFromFile } from '../../../utils/imageUtils';
import { FileDropzone } from '../../ui/FileDropzone';
import { StatusBanner } from '../../ui/StatusBanner';

const btnBase =
  'inline-flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed px-3 sm:px-3.5 py-2 text-xs font-extrabold cursor-pointer whitespace-nowrap';
const btnPrimary =
  `btn-3d-primary border border-emerald-300 text-white ${btnBase}`;
const btnAmber =
  `btn-3d-amber ${btnBase}`;
const btnSky =
  `btn-3d-sky ${btnBase}`;
const btnRose =
  `btn-3d-rose ${btnBase}`;
const btnViolet =
  `btn-3d-violet ${btnBase}`;
const btnSecondary =
  `btn-3d-secondary border ${btnBase}`;
const btnActive =
  `btn-3d-violet ring-2 ring-violet-300/80 ${btnBase}`;
const inputCls =
  'h-9 rounded-xl border border-slate-300 dark:border-[#3e557e] bg-white dark:bg-[#111b2e] px-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:border-emerald-400 focus:outline-none';

function colorDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114);
}

function estimateBorderColor(data: Uint8ClampedArray, w: number, h: number): [number, number, number] {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  const sample = (x: number, y: number) => {
    const idx = (y * w + x) * 4;
    if (data[idx + 3] < 200) return;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += r;
      existing.g += g;
      existing.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  };

  const stepX = Math.max(1, Math.floor(w / 80));
  const stepY = Math.max(1, Math.floor(h / 80));
  for (let x = 0; x < w; x += stepX) {
    sample(x, 0);
    sample(x, h - 1);
  }
  for (let y = 0; y < h; y += stepY) {
    sample(0, y);
    sample(w - 1, y);
  }

  let best: { count: number; r: number; g: number; b: number } | null = null;
  for (const bucket of buckets.values()) {
    if (!best || bucket.count > best.count) best = bucket;
  }
  if (!best) return [255, 255, 255];
  return [Math.round(best.r / best.count), Math.round(best.g / best.count), Math.round(best.b / best.count)];
}

function applyEdgeFeather(data: Uint8ClampedArray, w: number, h: number, radius: number, bgRgb: [number, number, number], decontaminate: boolean) {
  if (radius <= 0) return;
  const alphaCopy = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) alphaCopy[i] = data[i * 4 + 3];

  const r = Math.min(4, Math.max(1, Math.round(radius)));
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const a = alphaCopy[p];
      if (a === 0) continue;

      let minNeighbor = a;
      let sum = 0;
      let cnt = 0;
      for (let dy = -r; dy <= r; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -r; dx <= r; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const na = alphaCopy[ny * w + nx];
          if (na < minNeighbor) minNeighbor = na;
          sum += na;
          cnt++;
        }
      }

      if (minNeighbor < 250) {
        const idx = p * 4;
        const avg = Math.round(sum / cnt);
        data[idx + 3] = Math.min(a, avg);
        if (decontaminate && avg > 0 && avg < 245) {
          const factor = 1 - avg / 255;
          for (let c = 0; c < 3; c++) {
            const shifted = (data[idx + c] - bgRgb[c] * factor) / Math.max(0.2, 1 - factor);
            data[idx + c] = Math.max(0, Math.min(255, Math.round(shifted)));
          }
        }
      }
    }
  }
}

function floodFillRemove(
  imgData: ImageData,
  seeds: Array<[number, number]>,
  targetRgb: [number, number, number],
  tolerance: number,
  feather: number,
  decontaminate: boolean
): number {
  const { data, width: w, height: h } = imgData;
  const visited = new Uint8Array(w * h);
  const stack: number[] = [];

  for (const [sx, sy] of seeds) {
    if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue;
    const pos = sy * w + sx;
    if (visited[pos]) continue;
    const idx = pos * 4;
    if (data[idx + 3] === 0) {
      visited[pos] = 1;
      stack.push(pos);
    } else if (colorDistance(data[idx], data[idx + 1], data[idx + 2], targetRgb[0], targetRgb[1], targetRgb[2]) <= tolerance) {
      visited[pos] = 1;
      stack.push(pos);
    }
  }

  let removed = 0;
  while (stack.length > 0) {
    const pos = stack.pop()!;
    const idx = pos * 4;
    if (data[idx + 3] > 0) {
      data[idx + 3] = 0;
      removed++;
    }

    const x = pos % w;
    const y = (pos - x) / w;
    const neighbors: number[] = [];
    if (x > 0) neighbors.push(pos - 1);
    if (x < w - 1) neighbors.push(pos + 1);
    if (y > 0) neighbors.push(pos - w);
    if (y < h - 1) neighbors.push(pos + w);

    for (const np of neighbors) {
      if (visited[np]) continue;
      const ni = np * 4;
      if (data[ni + 3] === 0) {
        visited[np] = 1;
        stack.push(np);
        continue;
      }
      if (colorDistance(data[ni], data[ni + 1], data[ni + 2], targetRgb[0], targetRgb[1], targetRgb[2]) <= tolerance) {
        visited[np] = 1;
        stack.push(np);
      }
    }
  }

  if (removed > 0 && feather > 0) {
    applyEdgeFeather(data, w, h, feather, targetRgb, decontaminate);
  }
  return removed;
}

function globalColorRemove(
  imgData: ImageData,
  targetRgb: [number, number, number],
  tolerance: number,
  feather: number,
  decontaminate: boolean
): number {
  const { data, width: w, height: h } = imgData;
  const softRange = Math.max(4, feather * 6);
  let removed = 0;
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    if (data[idx + 3] === 0) continue;
    const dist = colorDistance(data[idx], data[idx + 1], data[idx + 2], targetRgb[0], targetRgb[1], targetRgb[2]);
    if (dist <= tolerance) {
      data[idx + 3] = 0;
      removed++;
    } else if (feather > 0 && dist <= tolerance + softRange) {
      const ratio = (dist - tolerance) / softRange;
      data[idx + 3] = Math.min(data[idx + 3], Math.round(ratio * 255));
      if (decontaminate) {
        const bgFactor = 1 - ratio;
        for (let c = 0; c < 3; c++) {
          const shifted = (data[idx + c] - targetRgb[c] * bgFactor) / Math.max(0.25, ratio);
          data[idx + c] = Math.max(0, Math.min(255, Math.round(shifted)));
        }
      }
    }
  }
  return removed;
}

export function ImageBackgroundRemoverTool() {
  const { setTaskProgress, completeTaskProgress, clearTaskProgress } = useProgress();
  const [file, setFile] = useState<File | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [toolMode, setToolMode] = useState<'auto' | 'manual'>('auto');
  const [manualAction, setManualAction] = useState<'erase' | 'restore'>('erase');
  const [brushSize, setBrushSize] = useState(36);
  const [tolerance, setTolerance] = useState(32);
  const [feather, setFeather] = useState(1);
  const [decontaminate, setDecontaminate] = useState(true);
  const [wandMode, setWandMode] = useState<'contiguous' | 'global'>('contiguous');
  const [bgPreview, setBgPreview] = useState<'transparent' | 'white' | 'black' | 'custom'>('transparent');
  const [customBgColor, setCustomBgColor] = useState('#2563eb');
  const [detectedHex, setDetectedHex] = useState<string>('#ffffff');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);
  const [outputSize, setOutputSize] = useState<number | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number; scale: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const originalRef = useRef<ImageData | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const loadSelectedFile = async ([f]: File[]) => {
    setError(null);
    setStatusMsg(null);
    setOutputSize(null);
    let tempUrl = '';
    try {
      const loaded = await loadImageFromFile(f);
      tempUrl = loaded.objectUrl;
      const { img } = loaded;
      const maxDim = 2000;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas context unavailable.');
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h);
      originalRef.current = new ImageData(new Uint8ClampedArray(data.data), w, h);
      const origCanvas = document.createElement('canvas');
      origCanvas.width = w;
      origCanvas.height = h;
      origCanvas.getContext('2d')?.putImageData(originalRef.current, 0, 0);
      originalCanvasRef.current = origCanvas;
      historyRef.current = [];
      setHistoryCount(0);
      setFile(f);
      setDims({ w, h });

      const [r, g, b] = estimateBorderColor(data.data, w, h);
      setDetectedHex(`#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`);
      setStatusMsg(
        scale < 1
          ? `Loaded (${w} × ${h}px). Choose "Auto Remove Full Background" OR switch to "Draw / Erase Manually" to brush away the background.`
          : `Loaded ${w} × ${h}px. Click "Auto Remove Full Background" OR switch to "Draw / Erase Manually" to paint freely.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load image.');
    } finally {
      if (tempUrl) URL.revokeObjectURL(tempUrl);
    }
  };

  const pushHistory = (current: ImageData) => {
    const snapshot = new ImageData(new Uint8ClampedArray(current.data), current.width, current.height);
    historyRef.current.push(snapshot);
    if (historyRef.current.length > 15) historyRef.current.shift();
    setHistoryCount(historyRef.current.length);
  };

  const handleAutoRemove = () => {
    const canvas = canvasRef.current;
    const orig = originalRef.current;
    if (!canvas || !orig) return;
    setBusy(true);
    setError(null);
    setTaskProgress('Removing full background…', 25);
    requestAnimationFrame(() => {
      try {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
        pushHistory(current);

        const fresh = new ImageData(new Uint8ClampedArray(orig.data), orig.width, orig.height);
        const w = fresh.width;
        const h = fresh.height;
        const bgRgb = estimateBorderColor(fresh.data, w, h);

        const seeds: Array<[number, number]> = [];
        const stepX = Math.max(1, Math.floor(w / 100));
        const stepY = Math.max(1, Math.floor(h / 100));
        for (let x = 0; x < w; x += stepX) {
          seeds.push([x, 0], [x, h - 1]);
        }
        for (let y = 0; y < h; y += stepY) {
          seeds.push([0, y], [w - 1, y]);
        }
        seeds.push([0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]);

        setTaskProgress('Cleaning background edges…', 70);
        const removed = floodFillRemove(fresh, seeds, bgRgb, tolerance, feather, decontaminate);
        ctx.putImageData(fresh, 0, 0);
        setDetectedHex(`#${bgRgb[0].toString(16).padStart(2, '0')}${bgRgb[1].toString(16).padStart(2, '0')}${bgRgb[2].toString(16).padStart(2, '0')}`);
        const pct = ((removed / (w * h)) * 100).toFixed(1);
        completeTaskProgress(`Background removed (${pct}%)!`);
        setStatusMsg(
          removed > 0
            ? `Removed ${pct}% of the full background. Need touch-ups? Switch to "Draw / Erase Manually" to erase or restore any spot.`
            : 'No border pixels matched the current tolerance. Increase Tolerance, click directly on the background, or use "Draw / Erase Manually".'
        );
      } catch {
        clearTaskProgress();
      } finally {
        setBusy(false);
      }
    });
  };

  const getBgCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, scale: 1 };
    const rect = canvas.getBoundingClientRect();
    const scale = rect.width > 0 ? rect.width / canvas.width : 1;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      scale,
    };
  };

  const drawManualBrush = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;

    if (manualAction === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else {
      const origCanvas = originalCanvasRef.current;
      if (origCanvas) {
        const pattern = ctx.createPattern(origCanvas, 'no-repeat');
        if (pattern) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = pattern;
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  };

  const handleBgPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !dims || busy) return;
    const pt = getBgCanvasPoint(e);
    setCursorPos({ x: pt.x * pt.scale, y: pt.y * pt.scale, scale: pt.scale });

    if (toolMode === 'manual') {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      pushHistory(ctx.getImageData(0, 0, canvas.width, canvas.height));
      e.currentTarget.setPointerCapture(e.pointerId);
      drawingRef.current = true;
      lastPointRef.current = { x: pt.x, y: pt.y };
      drawManualBrush({ x: pt.x, y: pt.y }, { x: pt.x + 0.1, y: pt.y + 0.1 });
      return;
    }

    // Auto mode: Magic Wand click removal
    const x = Math.floor(pt.x);
    const y = Math.floor(pt.y);
    if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const idx = (y * canvas.width + x) * 4;
    if (imgData.data[idx + 3] === 0) return;

    const targetRgb: [number, number, number] = [imgData.data[idx], imgData.data[idx + 1], imgData.data[idx + 2]];
    pushHistory(imgData);

    const removed =
      wandMode === 'contiguous'
        ? floodFillRemove(imgData, [[x, y]], targetRgb, tolerance, feather, decontaminate)
        : globalColorRemove(imgData, targetRgb, tolerance, feather, decontaminate);

    ctx.putImageData(imgData, 0, 0);
    setDetectedHex(`#${targetRgb[0].toString(16).padStart(2, '0')}${targetRgb[1].toString(16).padStart(2, '0')}${targetRgb[2].toString(16).padStart(2, '0')}`);
    setStatusMsg(`Erased ${removed.toLocaleString()} pixels (${wandMode === 'contiguous' ? 'connected area' : 'all matching pixels'}).`);
  };

  const handleBgPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getBgCanvasPoint(e);
    setCursorPos({ x: pt.x * pt.scale, y: pt.y * pt.scale, scale: pt.scale });
    if (toolMode !== 'manual' || !drawingRef.current || !lastPointRef.current) return;
    drawManualBrush(lastPointRef.current, { x: pt.x, y: pt.y });
    lastPointRef.current = { x: pt.x, y: pt.y };
  };

  const handleBgPointerUp = () => {
    if (drawingRef.current) {
      drawingRef.current = false;
      lastPointRef.current = null;
      setStatusMsg(
        manualAction === 'erase'
          ? 'Manual erase stroke saved. Made a mistake? Click Undo or switch to Restore brush.'
          : 'Restored original image pixels where you brushed.'
      );
    }
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const prev = historyRef.current.pop();
    if (!canvas || !prev) return;
    const ctx = canvas.getContext('2d');
    ctx?.putImageData(prev, 0, 0);
    setHistoryCount(historyRef.current.length);
    setStatusMsg('Undid the last removal step.');
  };

  const handleReset = () => {
    const canvas = canvasRef.current;
    const orig = originalRef.current;
    if (!canvas || !orig) return;
    const ctx = canvas.getContext('2d');
    ctx?.putImageData(new ImageData(new Uint8ClampedArray(orig.data), orig.width, orig.height), 0, 0);
    historyRef.current = [];
    setHistoryCount(0);
    setStatusMsg('Restored original image.');
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !file) return;
    setBusy(true);
    try {
      let exportCanvas = canvas;
      if (bgPreview !== 'transparent') {
        exportCanvas = document.createElement('canvas');
        exportCanvas.width = canvas.width;
        exportCanvas.height = canvas.height;
        const ctx = exportCanvas.getContext('2d');
        if (!ctx) throw new Error('Canvas context unavailable.');
        ctx.fillStyle = bgPreview === 'white' ? '#ffffff' : bgPreview === 'black' ? '#000000' : customBgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(canvas, 0, 0);
      }
      const blob = await canvasToBlob(exportCanvas, 'image/png');
      setOutputSize(blob.size);
      const base = file.name.replace(/\.[^.]+$/, '');
      triggerBlobDownload(blob, `${base}-no-bg.png`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.');
    } finally {
      setBusy(false);
    }
  };

  const bgPreviewStyle =
    bgPreview === 'white'
      ? { backgroundColor: '#ffffff' }
      : bgPreview === 'black'
      ? { backgroundColor: '#000000' }
      : bgPreview === 'custom'
      ? { backgroundColor: customBgColor }
      : undefined;

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) void loadSelectedFile([picked]);
          e.target.value = '';
        }}
      />

      {!file && (
        <FileDropzone
          accept="image/png,image/jpeg,image/webp"
          maxSizeMB={25}
          label="Tap or drop photo to remove background"
          hint="PNG, JPG, WEBP · Auto & Manual Brush"
          files={[]}
          onFiles={loadSelectedFile}
        />
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      <div
        className={file ? 'space-y-2.5' : 'hidden'}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const dropped = e.dataTransfer.files?.[0];
          if (dropped && dropped.type.startsWith('image/')) void loadSelectedFile([dropped]);
        }}
      >
        {/* Top compact highlighted 3D toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setToolMode('auto')}
              className={toolMode === 'auto' ? btnPrimary : btnSecondary}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto
            </button>
            <button
              type="button"
              onClick={() => setToolMode('manual')}
              className={toolMode === 'manual' ? btnViolet : btnSecondary}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              Brush
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleUndo} disabled={historyCount === 0} className={btnAmber} title="Undo last step">
              <Undo2 className="w-3.5 h-3.5 stroke-[2.6]" />
              Undo
              <span className="tabular-nums opacity-80">({historyCount})</span>
            </button>
            <button type="button" onClick={handleReset} className={btnRose} title="Reset image">
              <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={btnSky}
              title="Change photo"
            >
              <Upload className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="hidden sm:inline">Change</span>
            </button>
          </div>
        </div>

        {/* Canvas sits directly where the upload box was */}
        <div
          className={`relative overflow-hidden rounded-xl border border-slate-200 dark:border-[#1B263B] p-1.5 sm:p-2.5 flex items-center justify-center min-h-[220px] ${
            bgPreview === 'transparent' ? 'checker-bg' : ''
          }`}
          style={bgPreviewStyle}
        >
          <div className="relative inline-block leading-none touch-none select-none max-w-full">
            <canvas
              ref={canvasRef}
              onPointerDown={handleBgPointerDown}
              onPointerMove={handleBgPointerMove}
              onPointerUp={handleBgPointerUp}
              onPointerCancel={handleBgPointerUp}
              onPointerLeave={() => {
                handleBgPointerUp();
                setCursorPos(null);
              }}
              className={`block max-w-full max-h-[48vh] sm:max-h-[500px] w-auto h-auto object-contain rounded shadow-sm ${
                toolMode === 'manual' ? 'cursor-none' : 'cursor-crosshair'
              }`}
              title={
                toolMode === 'manual'
                  ? 'Drag to erase or restore parts of the photo manually'
                  : 'Click any color region to remove it with the Magic Wand'
              }
            />
            {toolMode === 'manual' && cursorPos && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm ${
                  manualAction === 'erase' ? 'border-rose-500 bg-rose-500/15' : 'border-emerald-400 bg-emerald-400/15'
                }`}
                style={{
                  left: cursorPos.x,
                  top: cursorPos.y,
                  width: Math.max(8, brushSize * cursorPos.scale),
                  height: Math.max(8, brushSize * cursorPos.scale),
                }}
              />
            )}
          </div>
          {statusMsg && (
            <div className="pointer-events-none absolute top-2 left-2 right-2 flex justify-center">
              <span className="rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-medium text-white backdrop-blur-sm truncate max-w-full">
                {statusMsg}
              </span>
            </div>
          )}
        </div>

        {/* Compact controls directly below canvas */}
        {toolMode === 'auto' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-2.5">
            <div className="space-y-0.5">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Tolerance</span>
                <span className="tabular-nums font-mono">{tolerance}</span>
              </div>
              <input
                type="range"
                min={5}
                max={120}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-full accent-emerald-500 h-4"
              />
            </div>

            <div className="space-y-0.5">
              <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Feather</span>
                <span className="tabular-nums font-mono">{feather}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                value={feather}
                onChange={(e) => setFeather(Number(e.target.value))}
                className="w-full accent-emerald-500 h-4"
              />
            </div>

            <div className="relative flex items-center">
              <select
                value={wandMode}
                onChange={(e) => setWandMode(e.target.value as 'contiguous' | 'global')}
                aria-label="Magic Wand Mode"
                className={`${inputCls} w-full appearance-none pr-8 font-medium cursor-pointer`}
              >
                <option value="contiguous">Connected</option>
                <option value="global">All Matching</option>
              </select>
              <ChevronDown className="pointer-events-none w-4 h-4 stroke-[2.5] text-emerald-500 absolute right-2 top-1/2 -translate-y-1/2" aria-hidden="true" />
            </div>

            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={decontaminate}
                onChange={(e) => setDecontaminate(e.target.checked)}
                className="rounded accent-emerald-500 h-3.5 w-3.5"
              />
              Clean halo
            </label>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-emerald-400/45 bg-emerald-50/40 dark:bg-[#0b1f1c] p-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setManualAction('erase')}
                className={manualAction === 'erase' ? btnActive : btnSecondary}
              >
                <Eraser className="w-3.5 h-3.5" /> Erase
              </button>
              <button
                type="button"
                onClick={() => setManualAction('restore')}
                className={manualAction === 'restore' ? btnActive : btnSecondary}
              >
                <Paintbrush className="w-3.5 h-3.5" /> Restore
              </button>
            </div>
            <div className="flex-1 min-w-[140px] flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-800 dark:text-emerald-100 whitespace-nowrap">
                Size <span className="font-mono text-emerald-600 dark:text-emerald-300">{brushSize}</span>
              </span>
              <input
                type="range"
                min={5}
                max={140}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-emerald-500 h-4"
              />
            </div>
          </div>
        )}

        {/* Primary action + BG color row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleAutoRemove} disabled={busy} className={btnPrimary}>
              <Sparkles className="w-3.5 h-3.5" />
              {busy ? 'Working…' : 'Remove BG'}
            </button>
            <button type="button" onClick={handleDownload} disabled={busy} className={btnSky}>
              <Download className="w-3.5 h-3.5 stroke-[2.5]" /> Download PNG {outputSize ? `(${formatBytes(outputSize)})` : ''}
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            {(['transparent', 'white', 'black', 'custom'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setBgPreview(opt)}
                title={`${opt} background`}
                className={`rounded-lg border px-2.5 py-1.5 capitalize cursor-pointer font-bold transition-all ${
                  bgPreview === opt
                    ? 'border-emerald-300 bg-emerald-500 text-white shadow-[0_2.5px_0_#047857]'
                    : 'border-slate-300 dark:border-[#3e557e] bg-slate-100 dark:bg-[#1a263e] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#243453]'
                }`}
              >
                {opt === 'transparent' ? 'None' : opt === 'custom' ? 'Color' : opt}
              </button>
            ))}
            {bgPreview === 'custom' && (
              <input
                type="color"
                value={customBgColor}
                onChange={(e) => setCustomBgColor(e.target.value)}
                className="h-6 w-7 rounded border border-slate-300 dark:border-[#1B263B] cursor-pointer"
                aria-label="Custom background color"
              />
            )}
            <span className="ml-1 inline-flex items-center" title={`Last color: ${detectedHex}`}>
              <Wand2 className="w-3 h-3 text-slate-400 mr-0.5" />
              <span className="inline-block h-3.5 w-3.5 rounded border border-slate-400" style={{ backgroundColor: detectedHex }} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

type InpaintDirection = 'auto' | 'horizontal' | 'vertical';
type InpaintMode = 'smart' | 'smooth';

function dilateMask(rawMask: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  if (radius <= 0) return new Uint8Array(rawMask);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!rawMask[p]) continue;
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w - 1, x + radius);
      for (let ny = y0; ny <= y1; ny++) {
        const dy = ny - y;
        const row = ny * w;
        for (let nx = x0; nx <= x1; nx++) {
          const dx = nx - x;
          if (dx * dx + dy * dy <= radius * radius) out[row + nx] = 1;
        }
      }
    }
  }
  return out;
}

/**
 * Computes a fast distance-from-boundary map inside the mask (1 on outer rim, larger deeper inside).
 */
function computeHoleDistance(mask: Uint8Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number): Uint16Array {
  const dist = new Uint16Array(w * h);
  const INF = 60000;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = y * w + x;
      dist[p] = mask[p] ? INF : 0;
    }
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = y * w + x;
      if (dist[p] === 0) continue;
      let d = dist[p];
      if (x > x0) d = Math.min(d, dist[p - 1] + 1);
      if (y > y0) d = Math.min(d, dist[p - w] + 1);
      dist[p] = d;
    }
  }
  for (let y = y1; y >= y0; y--) {
    for (let x = x1; x >= x0; x--) {
      const p = y * w + x;
      if (dist[p] === 0) continue;
      let d = dist[p];
      if (x < x1) d = Math.min(d, dist[p + 1] + 1);
      if (y < y1) d = Math.min(d, dist[p + w] + 1);
      dist[p] = d;
    }
  }
  return dist;
}

/**
 * Harmonic / Laplace membrane interpolation inside the masked ROI.
 * Eliminates crooked seams and boxy smears on gradients, skies, walls, and soft surfaces.
 */
function harmonicSmoothFill(
  data: Uint8ClampedArray,
  mask: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  direction: InpaintDirection
): void {
  const rw = x1 - x0 + 1;
  const rh = y1 - y0 + 1;
  const size = rw * rh;

  const rBuf = new Float32Array(size);
  const gBuf = new Float32Array(size);
  const bBuf = new Float32Array(size);
  const mBuf = new Uint8Array(size);
  const known = new Uint8Array(size);

  // Copy ROI into float buffers
  for (let ry = 0; ry < rh; ry++) {
    const gy = y0 + ry;
    for (let rx = 0; rx < rw; rx++) {
      const gx = x0 + rx;
      const gp = gy * w + gx;
      const lp = ry * rw + rx;
      if (mask[gp]) {
        mBuf[lp] = 1;
      } else {
        known[lp] = 1;
        const idx = gp * 4;
        rBuf[lp] = data[idx];
        gBuf[lp] = data[idx + 1];
        bBuf[lp] = data[idx + 2];
      }
    }
  }

  // Seed unknown pixels via directional onion-peel using wide radial weights
  const seedOffsets: Array<[number, number, number]> =
    direction === 'horizontal'
      ? [[-1, 0, 3], [1, 0, 3], [-2, 0, 2], [2, 0, 2], [-3, 0, 1.2], [3, 0, 1.2], [0, -1, 0.25], [0, 1, 0.25]]
      : direction === 'vertical'
      ? [[0, -1, 3], [0, 1, 3], [0, -2, 2], [0, 2, 2], [0, -3, 1.2], [0, 3, 1.2], [-1, 0, 0.25], [1, 0, 0.25]]
      : [[-1, 0, 1.2], [1, 0, 1.2], [0, -1, 1.2], [0, 1, 1.2], [-1, -1, 0.8], [1, -1, 0.8], [-1, 1, 0.8], [1, 1, 0.8], [-2, 0, 0.5], [2, 0, 0.5], [0, -2, 0.5], [0, 2, 0.5]];

  let remaining = 0;
  for (let i = 0; i < size; i++) if (mBuf[i]) remaining++;
  let guard = Math.max(rw, rh) + 16;
  while (remaining > 0 && guard-- > 0) {
    const front: number[] = [];
    for (let ry = 0; ry < rh; ry++) {
      for (let rx = 0; rx < rw; rx++) {
        const lp = ry * rw + rx;
        if (known[lp]) continue;
        let touched = false;
        if (rx > 0 && known[lp - 1]) touched = true;
        else if (rx < rw - 1 && known[lp + 1]) touched = true;
        else if (ry > 0 && known[lp - rw]) touched = true;
        else if (ry < rh - 1 && known[lp + rw]) touched = true;
        if (touched) front.push(lp);
      }
    }
    if (front.length === 0) break;
    for (const lp of front) {
      const rx = lp % rw;
      const ry = (lp - rx) / rw;
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sw = 0;
      for (const [dx, dy, wt] of seedOffsets) {
        const nx = rx + dx;
        const ny = ry + dy;
        if (nx >= 0 && nx < rw && ny >= 0 && ny < rh) {
          const np = ny * rw + nx;
          if (known[np]) {
            sr += rBuf[np] * wt;
            sg += gBuf[np] * wt;
            sb += bBuf[np] * wt;
            sw += wt;
          }
        }
      }
      if (sw > 0) {
        rBuf[lp] = sr / sw;
        gBuf[lp] = sg / sw;
        bBuf[lp] = sb / sw;
      }
    }
    for (const lp of front) {
      known[lp] = 1;
      remaining--;
    }
  }

  // Anisotropic Laplace relaxation (Gauss-Seidel SOR) for silky-smooth seamless shading
  const wx = direction === 'horizontal' ? 2.4 : direction === 'vertical' ? 0.45 : 1.0;
  const wy = direction === 'vertical' ? 2.4 : direction === 'horizontal' ? 0.45 : 1.0;
  const iters = Math.min(90, Math.max(36, Math.round(Math.max(rw, rh) * 0.7)));
  const omega = 1.55;

  for (let it = 0; it < iters; it++) {
    for (let ry = 1; ry < rh - 1; ry++) {
      const row = ry * rw;
      for (let rx = 1; rx < rw - 1; rx++) {
        const lp = row + rx;
        if (!mBuf[lp]) continue;
        const wSum = 2 * (wx + wy);
        const nr = ((rBuf[lp - 1] + rBuf[lp + 1]) * wx + (rBuf[lp - rw] + rBuf[lp + rw]) * wy) / wSum;
        const ng = ((gBuf[lp - 1] + gBuf[lp + 1]) * wx + (gBuf[lp - rw] + gBuf[lp + rw]) * wy) / wSum;
        const nb = ((bBuf[lp - 1] + bBuf[lp + 1]) * wx + (bBuf[lp - rw] + bBuf[lp + rw]) * wy) / wSum;
        rBuf[lp] += (nr - rBuf[lp]) * omega;
        gBuf[lp] += (ng - gBuf[lp]) * omega;
        bBuf[lp] += (nb - bBuf[lp]) * omega;
      }
    }
  }

  for (let ry = 0; ry < rh; ry++) {
    const gy = y0 + ry;
    for (let rx = 0; rx < rw; rx++) {
      const lp = ry * rw + rx;
      if (!mBuf[lp]) continue;
      const idx = (gy * w + (x0 + rx)) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(rBuf[lp])));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(gBuf[lp])));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(bBuf[lp])));
      data[idx + 3] = 255;
    }
  }
}

/**
 * Criminisi-inspired Exemplar Patch Synthesis.
 * Copies crisp matching texture & straight structural lines (window frames, bricks, wood, grass)
 * from surrounding unmasked pixels, then blends the seam smoothly into the background.
 */
function smartPatchInpaint(
  data: Uint8ClampedArray,
  origMask: Uint8Array,
  w: number,
  h: number,
  direction: InpaintDirection,
  grainStrength: number
): number {
  const mask = dilateMask(origMask, w, h, 2);

  // Bounding box of dilated mask
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  let totalMasked = 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (mask[row + x]) {
        totalMasked++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (totalMasked === 0) return 0;

  const holeW = x1 - x0 + 1;
  const holeH = y1 - y0 + 1;
  const holeMax = Math.max(holeW, holeH);

  // Patch radius scales naturally with object size so straight edges stay intact
  const patchR = holeMax > 140 ? 7 : holeMax > 70 ? 6 : holeMax > 28 ? 5 : 4;
  const pad = Math.max(32, Math.min(110, Math.round(holeMax * 0.85)));

  const rx0 = Math.max(0, x0 - pad);
  const ry0 = Math.max(0, y0 - pad);
  const rx1 = Math.min(w - 1, x1 + pad);
  const ry1 = Math.min(h - 1, y1 + pad);

  // Build valid source candidate centers (fully outside the dilated mask)
  const candX: number[] = [];
  const candY: number[] = [];
  const searchStride = holeMax > 160 ? 5 : holeMax > 85 ? 4 : holeMax > 40 ? 3 : 2;
  const checkMargin = patchR;

  const isPatchAllKnown = (cx: number, cy: number): boolean => {
    if (cx - checkMargin < 0 || cx + checkMargin >= w || cy - checkMargin < 0 || cy + checkMargin >= h) return false;
    // Fast check corners + center + cross
    const offsets = [
      [0, 0],
      [-checkMargin, -checkMargin],
      [checkMargin, -checkMargin],
      [-checkMargin, checkMargin],
      [checkMargin, checkMargin],
      [0, -checkMargin],
      [0, checkMargin],
      [-checkMargin, 0],
      [checkMargin, 0],
    ];
    for (const [dx, dy] of offsets) {
      if (mask[(cy + dy) * w + (cx + dx)]) return false;
    }
    return true;
  };

  for (let cy = ry0 + patchR; cy <= ry1 - patchR; cy += searchStride) {
    for (let cx = rx0 + patchR; cx <= rx1 - patchR; cx += searchStride) {
      if (direction === 'horizontal' && (cy < y0 - patchR * 2 || cy > y1 + patchR * 2)) continue;
      if (direction === 'vertical' && (cx < x0 - patchR * 2 || cx > x1 + patchR * 2)) continue;
      if (isPatchAllKnown(cx, cy)) {
        candX.push(cx);
        candY.push(cy);
      }
    }
  }

  // Fallback if directional constraint left too few candidates
  if (candX.length < 25) {
    candX.length = 0;
    candY.length = 0;
    for (let cy = ry0 + patchR; cy <= ry1 - patchR; cy += Math.max(2, searchStride)) {
      for (let cx = rx0 + patchR; cx <= rx1 - patchR; cx += Math.max(2, searchStride)) {
        if (isPatchAllKnown(cx, cy)) {
          candX.push(cx);
          candY.push(cy);
        }
      }
    }
  }

  // Keep search snappy on mobile by capping evenly spaced candidates (~450)
  if (candX.length > 450) {
    const keepStep = Math.ceil(candX.length / 450);
    const fx: number[] = [];
    const fy: number[] = [];
    for (let i = 0; i < candX.length; i += keepStep) {
      fx.push(candX[i]);
      fy.push(candY[i]);
    }
    candX.length = 0;
    candY.length = 0;
    for (let i = 0; i < fx.length; i++) {
      candX.push(fx[i]);
      candY.push(fy[i]);
    }
  }

  // If still virtually no valid source patch (e.g., whole image masked), fall back to harmonic fill
  if (candX.length < 6) {
    harmonicSmoothFill(data, mask, w, h, Math.max(0, x0 - 4), Math.max(0, y0 - 4), Math.min(w - 1, x1 + 4), Math.min(h - 1, y1 + 4), direction);
    return totalMasked;
  }

  // Keep working copy of original unmasked area so synthesis reads crisp real pixels
  const filled = new Uint8Array(w * h);
  const confidence = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) {
      filled[i] = 1;
      confidence[i] = 1;
    }
  }

  // Local smooth fill gives a warm backup baseline for boundary-matching stability
  const smoothCopy = new Uint8ClampedArray(data);
  harmonicSmoothFill(
    smoothCopy,
    mask,
    w,
    h,
    Math.max(0, x0 - 6),
    Math.max(0, y0 - 6),
    Math.min(w - 1, x1 + 6),
    Math.min(h - 1, y1 + 6),
    direction
  );

  // Sample offsets inside each patch (stride 2 on large patches for fast crisp matching)
  const matchStep = patchR >= 6 ? 2 : 1;
  const matchOffsets: Array<[number, number]> = [];
  for (let dy = -patchR; dy <= patchR; dy += matchStep) {
    for (let dx = -patchR; dx <= patchR; dx += matchStep) {
      matchOffsets.push([dx, dy]);
    }
  }

  // Priority-driven Criminisi patch filling
  let remaining = totalMasked;
  const maxSteps = Math.max(200, Math.ceil((totalMasked / Math.max(12, patchR * patchR)) * 3.5));

  for (let step = 0; step < maxSteps && remaining > 0; step++) {
    let bestPx = -1;
    let bestPy = -1;
    let bestPriority = -1;

    // Scan hole bbox for boundary pixels (missing pixel touching a filled pixel)
    for (let y = y0; y <= y1; y++) {
      const row = y * w;
      for (let x = x0; x <= x1; x++) {
        const p = row + x;
        if (filled[p]) continue;
        const nL = x > 0 ? filled[p - 1] : 0;
        const nR = x < w - 1 ? filled[p + 1] : 0;
        const nU = y > 0 ? filled[p - w] : 0;
        const nD = y < h - 1 ? filled[p + w] : 0;
        if (!(nL || nR || nU || nD)) continue;

        // Confidence term C(p)
        let cSum = 0;
        let cCnt = 0;
        let knownGrad = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            cSum += confidence[ny * w + nx];
            cCnt++;
          }
        }
        const conf = cSum / Math.max(1, cCnt);

        // Edge / Isophote strength so straight window frames & edges extend cleanly across first
        const gx = (nR && nL)
          ? Math.abs(data[(p + 1) * 4] - data[(p - 1) * 4]) +
            Math.abs(data[(p + 1) * 4 + 1] - data[(p - 1) * 4 + 1]) +
            Math.abs(data[(p + 1) * 4 + 2] - data[(p - 1) * 4 + 2])
          : 0;
        const gy = (nD && nU)
          ? Math.abs(data[(p + w) * 4] - data[(p - w) * 4]) +
            Math.abs(data[(p + w) * 4 + 1] - data[(p - w) * 4 + 1]) +
            Math.abs(data[(p + w) * 4 + 2] - data[(p - w) * 4 + 2])
          : 0;
        knownGrad = Math.min(255, (gx + gy) / 3);

        // Prefer straight horizontal/vertical continuation when user chose a direction
        let dirBoost = 1;
        if (direction === 'horizontal' && (nL || nR) && !(nU && nD)) dirBoost = 1.6;
        if (direction === 'vertical' && (nU || nD) && !(nL && nR)) dirBoost = 1.6;

        const priority = (conf + 0.08) * (1 + (knownGrad / 90) * 2.2) * dirBoost;
        if (priority > bestPriority) {
          bestPriority = priority;
          bestPx = x;
          bestPy = y;
        }
      }
    }

    if (bestPx < 0 || bestPy < 0) break;

    // Collect known comparison pixels inside target patch
    const knownSamples: Array<[number, number, number, number, number]> = [];
    for (const [dx, dy] of matchOffsets) {
      const tx = bestPx + dx;
      const ty = bestPy + dy;
      if (tx < 0 || tx >= w || ty < 0 || ty >= h) continue;
      const tp = ty * w + tx;
      if (filled[tp]) {
        const idx = tp * 4;
        knownSamples.push([dx, dy, data[idx], data[idx + 1], data[idx + 2]]);
      }
    }

    // Find best matching source patch using SSD + subtle spatial distance penalty
    let bestCx = candX[0];
    let bestCy = candY[0];
    let bestScore = Infinity;

    const sampleCount = knownSamples.length;
    for (let i = 0; i < candX.length; i++) {
      const cx = candX[i];
      const cy = candY[i];
      let err = 0;
      for (let k = 0; k < sampleCount; k++) {
        const [dx, dy, tr, tg, tb] = knownSamples[k];
        const sidx = ((cy + dy) * w + (cx + dx)) * 4;
        const dr = data[sidx] - tr;
        const dg = data[sidx + 1] - tg;
        const db = data[sidx + 2] - tb;
        err += dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
      }
      const distPenalty = ((cx - bestPx) * (cx - bestPx) + (cy - bestPy) * (cy - bestPy)) * 0.012;
      const score = err / Math.max(1, sampleCount) + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestCx = cx;
        bestCy = cy;
      }
    }

    // Fine 1-pixel local refinement around the winning candidate for razor-sharp straight lines
    const baseCx = bestCx;
    const baseCy = bestCy;
    for (let ry = -2; ry <= 2; ry++) {
      for (let rx = -2; rx <= 2; rx++) {
        const cx = baseCx + rx;
        const cy = baseCy + ry;
        if (!isPatchAllKnown(cx, cy)) continue;
        let err = 0;
        for (let k = 0; k < sampleCount; k++) {
          const [dx, dy, tr, tg, tb] = knownSamples[k];
          const sidx = ((cy + dy) * w + (cx + dx)) * 4;
          const dr = data[sidx] - tr;
          const dg = data[sidx + 1] - tg;
          const db = data[sidx + 2] - tb;
          err += dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
        }
        const score = err / Math.max(1, sampleCount);
        if (score < bestScore) {
          bestScore = score;
          bestCx = cx;
          bestCy = cy;
        }
      }
    }

    // Paste crisp pixels from best matching patch into unknown slots of target patch
    let avgConf = 0;
    let avgCnt = 0;
    for (let dy = -patchR; dy <= patchR; dy++) {
      const ty = bestPy + dy;
      if (ty < 0 || ty >= h) continue;
      for (let dx = -patchR; dx <= patchR; dx++) {
        const tx = bestPx + dx;
        if (tx < 0 || tx >= w) continue;
        const tp = ty * w + tx;
        if (filled[tp]) {
          avgConf += confidence[tp];
          avgCnt++;
        }
      }
    }
    const nextConf = avgCnt > 0 ? Math.max(0.2, avgConf / avgCnt) : 0.4;

    let filledThisStep = 0;
    for (let dy = -patchR; dy <= patchR; dy++) {
      const ty = bestPy + dy;
      const sy = bestCy + dy;
      if (ty < 0 || ty >= h || sy < 0 || sy >= h) continue;
      for (let dx = -patchR; dx <= patchR; dx++) {
        const tx = bestPx + dx;
        const sx = bestCx + dx;
        if (tx < 0 || tx >= w || sx < 0 || sx >= w) continue;
        const tp = ty * w + tx;
        if (filled[tp]) continue;
        const tidx = tp * 4;
        const sidx = (sy * w + sx) * 4;
        data[tidx] = data[sidx];
        data[tidx + 1] = data[sidx + 1];
        data[tidx + 2] = data[sidx + 2];
        data[tidx + 3] = 255;
        filled[tp] = 1;
        confidence[tp] = nextConf;
        filledThisStep++;
        remaining--;
      }
    }
    if (filledThisStep === 0) break;
  }

  // Fill any leftover isolated pixels with the harmonic baseline
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = y * w + x;
      if (!filled[p]) {
        const idx = p * 4;
        data[idx] = smoothCopy[idx];
        data[idx + 1] = smoothCopy[idx + 1];
        data[idx + 2] = smoothCopy[idx + 2];
        data[idx + 3] = 255;
      }
    }
  }

  // Seamless boundary color feathering so edges melt naturally into the background (no boxy jump!)
  const distMap = computeHoleDistance(mask, w, h, Math.max(0, x0 - 2), Math.max(0, y0 - 2), Math.min(w - 1, x1 + 2), Math.min(h - 1, y1 + 2));
  const blendCopy = new Uint8ClampedArray(data);
  const featherWidth = 4;
  for (let y = Math.max(1, y0); y <= Math.min(h - 2, y1); y++) {
    for (let x = Math.max(1, x0); x <= Math.min(w - 2, x1); x++) {
      const p = y * w + x;
      const d = distMap[p];
      if (d === 0 || d > featherWidth) continue;
      // Blend slightly toward the smooth harmonic rim color right along the outer 1-4px seam
      const t = 1 - d / (featherWidth + 1);
      const smoothMix = t * t * 0.45;
      const idx = p * 4;
      const br =
        (blendCopy[idx - 4] + blendCopy[idx + 4] + blendCopy[idx - w * 4] + blendCopy[idx + w * 4]) * 0.25;
      const bg =
        (blendCopy[idx - 3] + blendCopy[idx + 5] + blendCopy[idx - w * 4 + 1] + blendCopy[idx + w * 4 + 1]) * 0.25;
      const bb =
        (blendCopy[idx - 2] + blendCopy[idx + 6] + blendCopy[idx - w * 4 + 2] + blendCopy[idx + w * 4 + 2]) * 0.25;
      const targetR = br * 0.55 + smoothCopy[idx] * 0.45;
      const targetG = bg * 0.55 + smoothCopy[idx + 1] * 0.45;
      const targetB = bb * 0.55 + smoothCopy[idx + 2] * 0.45;
      data[idx] = Math.round(blendCopy[idx] * (1 - smoothMix) + targetR * smoothMix);
      data[idx + 1] = Math.round(blendCopy[idx + 1] * (1 - smoothMix) + targetG * smoothMix);
      data[idx + 2] = Math.round(blendCopy[idx + 2] * (1 - smoothMix) + targetB * smoothMix);
    }
  }

  // Subtle deterministic texture grain so photographic backgrounds never look plasticky
  if (grainStrength > 0) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        const hash = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
        const noise = ((hash - Math.floor(hash)) * 2 - 1) * grainStrength;
        const idx = i * 4;
        data[idx] = Math.max(0, Math.min(255, Math.round(data[idx] + noise)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round(data[idx + 1] + noise)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round(data[idx + 2] + noise)));
      }
    }
  }

  return totalMasked;
}

function inpaintMaskedRegion(
  imgData: ImageData,
  mask: Uint8Array,
  direction: InpaintDirection,
  grainStrength: number,
  mode: InpaintMode = 'smart'
): number {
  const { data, width: w, height: h } = imgData;
  if (mode === 'smooth') {
    const dilated = dilateMask(mask, w, h, 2);
    let x0 = w;
    let y0 = h;
    let x1 = 0;
    let y1 = 0;
    let count = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (dilated[y * w + x]) {
          count++;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (count === 0) return 0;
    harmonicSmoothFill(data, dilated, w, h, Math.max(0, x0 - 6), Math.max(0, y0 - 6), Math.min(w - 1, x1 + 6), Math.min(h - 1, y1 + 6), direction);
    if (grainStrength > 0) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = y * w + x;
          if (!dilated[i]) continue;
          const hash = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
          const noise = ((hash - Math.floor(hash)) * 2 - 1) * grainStrength;
          const idx = i * 4;
          data[idx] = Math.max(0, Math.min(255, Math.round(data[idx] + noise)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(data[idx + 1] + noise)));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round(data[idx + 2] + noise)));
        }
      }
    }
    return count;
  }

  return smartPatchInpaint(data, mask, w, h, direction, grainStrength);
}

export function ImageObjectRemoverTool() {
  const { setTaskProgress, completeTaskProgress, clearTaskProgress } = useProgress();
  const [file, setFile] = useState<File | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [brushSize, setBrushSize] = useState(32);
  const [drawMode, setDrawMode] = useState<'brush' | 'eraser'>('brush');
  const [fillMode, setFillMode] = useState<InpaintMode>('smart');
  const [direction, setDirection] = useState<InpaintDirection>('auto');
  const [grain, setGrain] = useState(1);
  const [busy, setBusy] = useState(false);
  const [hasMask, setHasMask] = useState(false);
  const [maskHistoryCount, setMaskHistoryCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number; scale: number } | null>(null);

  const imageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const originalRef = useRef<ImageData | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const maskHistoryRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const clearMask = useCallback(() => {
    const mc = maskCanvasRef.current;
    if (!mc) return;
    const ctx = mc.getContext('2d');
    ctx?.clearRect(0, 0, mc.width, mc.height);
    maskHistoryRef.current = [];
    setMaskHistoryCount(0);
    setHasMask(false);
  }, []);

  const loadSelectedFile = async ([f]: File[]) => {
    setError(null);
    setStatusMsg(null);
    let tempUrl = '';
    try {
      const loaded = await loadImageFromFile(f);
      tempUrl = loaded.objectUrl;
      const { img } = loaded;
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const ic = imageCanvasRef.current;
      const mc = maskCanvasRef.current;
      if (!ic || !mc) return;
      ic.width = w;
      ic.height = h;
      mc.width = w;
      mc.height = h;

      const ictx = ic.getContext('2d', { willReadFrequently: true });
      if (!ictx) throw new Error('Canvas context unavailable.');
      ictx.drawImage(img, 0, 0, w, h);
      const data = ictx.getImageData(0, 0, w, h);
      originalRef.current = new ImageData(new Uint8ClampedArray(data.data), w, h);
      historyRef.current = [];
      setHistoryCount(0);
      clearMask();
      setFile(f);
      setDims({ w, h });
      setStatusMsg('Paint red over any unwanted text, watermark, blemish, or small object, then click "Remove Object".');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load image.');
    } finally {
      if (tempUrl) URL.revokeObjectURL(tempUrl);
    }
  };

  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const mc = maskCanvasRef.current;
    if (!mc) return { x: 0, y: 0, scale: 1 };
    const rect = mc.getBoundingClientRect();
    const scale = rect.width > 0 ? rect.width / mc.width : 1;
    return {
      x: ((e.clientX - rect.left) / rect.width) * mc.width,
      y: ((e.clientY - rect.top) / rect.height) * mc.height,
      scale,
    };
  };

  const pushMaskSnapshot = () => {
    const mc = maskCanvasRef.current;
    if (!mc) return;
    const ctx = mc.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, mc.width, mc.height);
    maskHistoryRef.current.push(snap);
    if (maskHistoryRef.current.length > 20) maskHistoryRef.current.shift();
    setMaskHistoryCount(maskHistoryRef.current.length);
  };

  const strokeAt = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const mc = maskCanvasRef.current;
    if (!mc) return;
    const ctx = mc.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    if (drawMode === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.58)';
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
    if (drawMode === 'brush') setHasMask(true);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dims || busy) return;
    pushMaskSnapshot();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    setCursorPos({ x: pt.x * pt.scale, y: pt.y * pt.scale, scale: pt.scale });
    lastPointRef.current = { x: pt.x, y: pt.y };
    strokeAt({ x: pt.x, y: pt.y }, { x: pt.x + 0.1, y: pt.y + 0.1 });
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    setCursorPos({ x: pt.x * pt.scale, y: pt.y * pt.scale, scale: pt.scale });
    if (!drawingRef.current || !lastPointRef.current) return;
    strokeAt(lastPointRef.current, { x: pt.x, y: pt.y });
    lastPointRef.current = { x: pt.x, y: pt.y };
  };

  const onPointerUp = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleUndoMaskStroke = () => {
    const mc = maskCanvasRef.current;
    const prev = maskHistoryRef.current.pop();
    if (!mc || !prev) return;
    const ctx = mc.getContext('2d', { willReadFrequently: true });
    ctx?.putImageData(prev, 0, 0);
    setMaskHistoryCount(maskHistoryRef.current.length);
    const d = prev.data;
    let anyAlpha = false;
    for (let i = 3; i < d.length; i += 4) {
      if (d[i] > 20) {
        anyAlpha = true;
        break;
      }
    }
    setHasMask(anyAlpha);
    setStatusMsg('Undid the last brush stroke.');
  };

  const handleRemoveObject = () => {
    const ic = imageCanvasRef.current;
    const mc = maskCanvasRef.current;
    if (!ic || !mc) return;
    setBusy(true);
    setError(null);
    setTaskProgress('Removing selected object…', 30);
    requestAnimationFrame(() => {
      try {
        const ictx = ic.getContext('2d', { willReadFrequently: true });
        const mctx = mc.getContext('2d', { willReadFrequently: true });
        if (!ictx || !mctx) return;
        const w = ic.width;
        const h = ic.height;
        const maskData = mctx.getImageData(0, 0, w, h).data;
        const mask = new Uint8Array(w * h);
        let count = 0;
        for (let i = 0; i < w * h; i++) {
          if (maskData[i * 4 + 3] > 20) {
            mask[i] = 1;
            count++;
          }
        }
        if (count === 0) {
          clearTaskProgress();
          setError('Paint over the unwanted object or blemish first.');
          return;
        }

        const current = ictx.getImageData(0, 0, w, h);
        historyRef.current.push(new ImageData(new Uint8ClampedArray(current.data), w, h));
        if (historyRef.current.length > 15) historyRef.current.shift();
        setHistoryCount(historyRef.current.length);

        setTaskProgress(fillMode === 'smart' ? 'Matching surrounding texture & lines…' : 'Blending smooth background…', 65);
        const filled = inpaintMaskedRegion(current, mask, direction, grain, fillMode);
        ictx.putImageData(current, 0, 0);
        clearMask();
        completeTaskProgress('Object removed!');
        setStatusMsg(`Blended seamlessly (${filled.toLocaleString()} px).`);
      } catch {
        clearTaskProgress();
      } finally {
        setBusy(false);
      }
    });
  };

  const handleUndo = () => {
    const ic = imageCanvasRef.current;
    const prev = historyRef.current.pop();
    if (!ic || !prev) return;
    ic.getContext('2d')?.putImageData(prev, 0, 0);
    setHistoryCount(historyRef.current.length);
    setStatusMsg('Undid the last object removal pass.');
  };

  const handleReset = () => {
    const ic = imageCanvasRef.current;
    const orig = originalRef.current;
    if (!ic || !orig) return;
    ic.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(orig.data), orig.width, orig.height), 0, 0);
    historyRef.current = [];
    setHistoryCount(0);
    clearMask();
    setStatusMsg('Restored original image.');
  };

  const handleDownload = async (format: 'image/png' | 'image/jpeg') => {
    const ic = imageCanvasRef.current;
    if (!ic || !file) return;
    const blob = await canvasToBlob(ic, format, format === 'image/jpeg' ? 0.92 : undefined);
    const base = file.name.replace(/\.[^.]+$/, '');
    triggerBlobDownload(blob, `${base}-cleaned.${format === 'image/png' ? 'png' : 'jpg'}`);
  };

  useEffect(() => {
    if (!file) clearMask();
  }, [file, clearMask]);

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) void loadSelectedFile([picked]);
          e.target.value = '';
        }}
      />

      {!file && (
        <FileDropzone
          accept="image/png,image/jpeg,image/webp"
          maxSizeMB={25}
          label="Tap or drop photo to remove object"
          hint="PNG, JPG, WEBP · Brush & Undo"
          files={[]}
          onFiles={loadSelectedFile}
        />
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      <div
        className={file ? 'space-y-2.5' : 'hidden'}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const dropped = e.dataTransfer.files?.[0];
          if (dropped && dropped.type.startsWith('image/')) void loadSelectedFile([dropped]);
        }}
      >
        {/* Top compact highlighted 3D toolbar right above canvas */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawMode('brush')}
              className={drawMode === 'brush' ? btnActive : btnSecondary}
            >
              <Paintbrush className="w-3.5 h-3.5" /> Brush
            </button>
            <button
              type="button"
              onClick={() => setDrawMode('eraser')}
              className={drawMode === 'eraser' ? btnRose : btnSecondary}
            >
              <Eraser className="w-3.5 h-3.5" /> Eraser
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndoMaskStroke}
              disabled={maskHistoryCount === 0}
              className={btnAmber}
              title="Undo last brush stroke"
            >
              <Undo2 className="w-3.5 h-3.5 stroke-[2.6]" />
              Undo
              <span className="tabular-nums opacity-80">({maskHistoryCount})</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className={btnRose}
              title="Reset image"
            >
              <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={btnSky}
              title="Change photo"
            >
              <Upload className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="hidden sm:inline">Change</span>
            </button>
          </div>
        </div>

        {/* Canvas replaces the upload box directly */}
        <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-100/60 dark:bg-[#060A12] p-1.5 sm:p-2.5 flex items-center justify-center min-h-[220px]">
          <div className="relative inline-block leading-none touch-none select-none max-w-full">
            <canvas ref={imageCanvasRef} className="block max-w-full max-h-[48vh] sm:max-h-[520px] w-auto h-auto rounded shadow-sm" />
            <canvas
              ref={maskCanvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onPointerLeave={() => {
                onPointerUp();
                setCursorPos(null);
              }}
              className="absolute inset-0 w-full h-full cursor-none rounded"
            />
            {cursorPos && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm ${
                  drawMode === 'eraser' ? 'border-emerald-400 bg-emerald-400/15' : 'border-rose-500 bg-rose-500/20'
                }`}
                style={{
                  left: cursorPos.x,
                  top: cursorPos.y,
                  width: Math.max(8, brushSize * cursorPos.scale),
                  height: Math.max(8, brushSize * cursorPos.scale),
                }}
              />
            )}
          </div>
          {statusMsg && (
            <div className="pointer-events-none absolute top-2 left-2 right-2 flex justify-center">
              <span className="rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-medium text-white backdrop-blur-sm truncate max-w-full">
                {statusMsg}
              </span>
            </div>
          )}
        </div>

        {/* Compact brush & fill options strip directly below canvas */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-2.5">
          <div className="flex-1 min-w-[140px] flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              Brush <span className="font-mono text-emerald-600 dark:text-emerald-300">{brushSize}</span>
            </span>
            <input
              type="range"
              min={6}
              max={120}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-full accent-emerald-500 h-4"
            />
          </div>

          <div className="relative">
            <select
              value={fillMode}
              onChange={(e) => setFillMode(e.target.value as InpaintMode)}
              aria-label="Blend Mode"
              className={`${inputCls} appearance-none pr-8 font-bold cursor-pointer`}
            >
              <option value="smart">Smart Patch</option>
              <option value="smooth">Smooth Sky</option>
            </select>
            <ChevronDown className="pointer-events-none w-4 h-4 stroke-[2.5] text-emerald-500 absolute right-2 top-1/2 -translate-y-1/2" aria-hidden="true" />
          </div>

          <div className="relative">
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as InpaintDirection)}
              aria-label="Fill Direction"
              className={`${inputCls} appearance-none pr-8 font-medium cursor-pointer`}
            >
              <option value="auto">Dir: Auto</option>
              <option value="horizontal">Dir: Left/Right</option>
              <option value="vertical">Dir: Top/Bottom</option>
            </select>
            <ChevronDown className="pointer-events-none w-4 h-4 stroke-[2.5] text-emerald-500 absolute right-2 top-1/2 -translate-y-1/2" aria-hidden="true" />
          </div>

          <div className="flex items-center gap-1.5 min-w-[100px]">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              Grain <span className="font-mono">{grain}</span>
            </span>
            <input
              type="range"
              min={0}
              max={8}
              value={grain}
              onChange={(e) => setGrain(Number(e.target.value))}
              className="w-16 accent-emerald-500 h-4"
            />
          </div>
        </div>

        {/* Primary action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleRemoveObject} disabled={busy || !hasMask} className={btnPrimary}>
              <Sparkles className="w-3.5 h-3.5" />
              {busy ? 'Removing…' : 'Remove Object'}
            </button>
            <button type="button" onClick={clearMask} disabled={!hasMask} className={btnRose}>
              Clear Mask
            </button>
            <button type="button" onClick={handleUndo} disabled={historyCount === 0} className={btnAmber} title="Undo last object removal">
              <Undo2 className="w-3.5 h-3.5 stroke-[2.6]" /> Undo Img ({historyCount})
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void handleDownload('image/png')} disabled={busy} className={btnSky}>
              <Download className="w-3.5 h-3.5 stroke-[2.5]" /> PNG
            </button>
            <button type="button" onClick={() => void handleDownload('image/jpeg')} disabled={busy} className={btnViolet}>
              <Download className="w-3.5 h-3.5 stroke-[2.5]" /> JPG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
