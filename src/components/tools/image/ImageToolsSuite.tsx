import JSZip from 'jszip';
import { Download, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatBytes, replaceFileExt, triggerBlobDownload, triggerDataUrlDownload } from '../../../utils/format';
import { canvasToBlob, loadImageFromFile, parseJpegExif, type ExifEntry } from '../../../utils/imageUtils';
import { CopyButton } from '../../ui/CopyButton';
import { FileDropzone } from '../../ui/FileDropzone';
import { StatusBanner } from '../../ui/StatusBanner';
import { ImageBackgroundRemoverTool, ImageObjectRemoverTool } from './ImageRemovalTools';

const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';
const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';

function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const created = URL.createObjectURL(blob);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [blob]);
  return url;
}

// ============================================================================
// 1. Format Converter & Compressor (covers JPG/PNG/WEBP conversions + Compress)
// ============================================================================
function ImageConvertCompressTool({
  slug,
}: {
  slug: string;
}) {
  const defaultTarget =
    slug === 'jpg-to-png'
      ? 'image/png'
      : slug === 'png-to-jpg' || slug === 'webp-to-jpg'
      ? 'image/jpeg'
      : slug === 'jpg-to-webp' || slug === 'png-to-webp'
      ? 'image/webp'
      : 'image/webp';

  const lockFormat = slug !== 'image-converter' && slug !== 'image-compressor';
  const [file, setFile] = useState<File | null>(null);
  const [targetMime, setTargetMime] = useState<string>(defaultTarget);
  const [quality, setQuality] = useState<number>(slug === 'image-compressor' ? 75 : 90);
  const [maxWidth, setMaxWidth] = useState<string>('');
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [dims, setDims] = useState<{ origW: number; origH: number; outW: number; outH: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const outputUrl = useObjectUrl(outputBlob);
  const sourceUrl = useObjectUrl(file);

  useEffect(() => {
    setTargetMime(defaultTarget);
    setOutputBlob(null);
    setError(null);
  }, [slug, defaultTarget]);

  const handleProcess = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    let tempUrl = '';
    try {
      const loaded = await loadImageFromFile(file);
      tempUrl = loaded.objectUrl;
      const { img } = loaded;
      const desiredMax = maxWidth ? Math.max(16, parseInt(maxWidth, 10) || img.naturalWidth) : img.naturalWidth;
      const scale = Math.min(1, desiredMax / img.naturalWidth);
      const outW = Math.max(1, Math.round(img.naturalWidth * scale));
      const outH = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable.');

      if (targetMime === 'image/jpeg') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, outW, outH);
      }
      ctx.drawImage(img, 0, 0, outW, outH);
      const blob = await canvasToBlob(canvas, targetMime, targetMime === 'image/png' ? undefined : quality / 100);
      setOutputBlob(blob);
      setDims({ origW: img.naturalWidth, origH: img.naturalHeight, outW, outH });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to process image.');
    } finally {
      if (tempUrl) URL.revokeObjectURL(tempUrl);
      setBusy(false);
    }
  };

  const ext = targetMime === 'image/png' ? 'png' : targetMime === 'image/jpeg' ? 'jpg' : 'webp';
  const savings = file && outputBlob ? ((file.size - outputBlob.size) / file.size) * 100 : 0;

  return (
    <div className="space-y-3 sm:space-y-4">
      <FileDropzone
        accept={
          slug === 'jpg-to-png' || slug === 'jpg-to-webp'
            ? 'image/jpeg,.jpg,.jpeg'
            : slug === 'png-to-jpg' || slug === 'png-to-webp'
            ? 'image/png,.png'
            : slug === 'webp-to-jpg'
            ? 'image/webp,.webp'
            : 'image/jpeg,image/png,image/webp'
        }
        maxSizeMB={30}
        files={file ? [file] : []}
        onFiles={([f]) => {
          setFile(f);
          setOutputBlob(null);
          setError(null);
          if (slug === 'image-compressor' && ['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
            setTargetMime(f.type === 'image/png' ? 'image/webp' : f.type);
          }
        }}
        onRemoveFile={() => {
          setFile(null);
          setOutputBlob(null);
          setDims(null);
        }}
      />

      {file && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
          {!lockFormat && (
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Output Format
              <select value={targetMime} onChange={(e) => setTargetMime(e.target.value)} className={inputCls}>
                <option value="image/webp">WEBP</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/png">PNG (Lossless)</option>
              </select>
            </label>
          )}

          {targetMime !== 'image/png' && (
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Quality: <span className="tabular-nums font-semibold text-slate-900 dark:text-white">{quality}%</span>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-blue-600 mt-2"
              />
            </label>
          )}

          {slug === 'image-compressor' && (
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Max Width (px, optional)
              <input
                type="number"
                min={16}
                placeholder="Keep original"
                value={maxWidth}
                onChange={(e) => setMaxWidth(e.target.value)}
                className={inputCls}
              />
            </label>
          )}

          {targetMime === 'image/jpeg' && (
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Transparency Fill Color
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-10 w-12 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-500">{bgColor}</span>
              </div>
            </label>
          )}
        </div>
      )}

      {file && (
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleProcess} disabled={busy} className={btnPrimary}>
            {busy ? 'Processing...' : slug === 'image-compressor' ? 'Compress Image' : `Convert to ${ext.toUpperCase()}`}
          </button>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              setOutputBlob(null);
              setDims(null);
              setError(null);
            }}
            className={btnSecondary}
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      {outputBlob && outputUrl && file && (
        <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-[#1B263B]">
          <StatusBanner variant="success">
            Processed successfully. Original: <strong>{formatBytes(file.size)}</strong> → Output:{' '}
            <strong>{formatBytes(outputBlob.size)}</strong>{' '}
            ({savings >= 0 ? `${savings.toFixed(1)}% smaller` : `${Math.abs(savings).toFixed(1)}% larger`})
            {dims && ` · ${dims.outW}×${dims.outH} px`}
          </StatusBanner>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {sourceUrl && (
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Original ({formatBytes(file.size)})</p>
                <div className="checker-bg rounded-xl border border-slate-200 dark:border-[#1B263B] p-1.5 flex items-center justify-center min-h-[120px]">
                  <img src={sourceUrl} alt="Original upload preview" className="max-h-44 sm:max-h-72 object-contain rounded" />
                </div>
              </div>
            )}
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {ext.toUpperCase()} ({formatBytes(outputBlob.size)})
              </p>
              <div className="checker-bg rounded-xl border border-slate-200 dark:border-[#1B263B] p-1.5 flex items-center justify-center min-h-[120px]">
                <img src={outputUrl} alt="Processed image preview" className="max-h-44 sm:max-h-72 object-contain rounded" />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => triggerBlobDownload(outputBlob, replaceFileExt(file.name, ext))}
            className={btnPrimary}
          >
            <Download className="w-4 h-4" /> Download {ext.toUpperCase()}
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. Image Resizer
// ============================================================================
function ImageResizerTool() {
  const [file, setFile] = useState<File | null>(null);
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [lockRatio, setLockRatio] = useState(true);
  const [format, setFormat] = useState('image/png');
  const [quality, setQuality] = useState(92);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const outputUrl = useObjectUrl(outputBlob);

  const onSelectFile = async ([f]: File[]) => {
    setFile(f);
    setOutputBlob(null);
    setError(null);
    try {
      const { img, objectUrl } = await loadImageFromFile(f);
      setOrigW(img.naturalWidth);
      setOrigH(img.naturalHeight);
      setWidth(String(img.naturalWidth));
      setHeight(String(img.naturalHeight));
      URL.revokeObjectURL(objectUrl);
      if (['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) setFormat(f.type);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to read image dimensions.');
    }
  };

  const handleWidthChange = (val: string) => {
    setWidth(val);
    const n = parseInt(val, 10);
    if (lockRatio && origW > 0 && origH > 0 && Number.isFinite(n) && n > 0) {
      setHeight(String(Math.max(1, Math.round((n * origH) / origW))));
    }
  };

  const handleHeightChange = (val: string) => {
    setHeight(val);
    const n = parseInt(val, 10);
    if (lockRatio && origW > 0 && origH > 0 && Number.isFinite(n) && n > 0) {
      setWidth(String(Math.max(1, Math.round((n * origW) / origH))));
    }
  };

  const handleResize = async () => {
    if (!file) return;
    const w = parseInt(width, 10);
    const h = parseInt(height, 10);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 8000 || h > 8000) {
      setError('Enter valid width and height values between 1 and 8000 pixels.');
      return;
    }
    setError(null);
    let tempUrl = '';
    try {
      const loaded = await loadImageFromFile(file);
      tempUrl = loaded.objectUrl;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(loaded.img, 0, 0, w, h);
      const blob = await canvasToBlob(canvas, format, format === 'image/png' ? undefined : quality / 100);
      setOutputBlob(blob);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Resize failed.');
    } finally {
      if (tempUrl) URL.revokeObjectURL(tempUrl);
    }
  };

  const ext = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';

  return (
    <div className="space-y-3 sm:space-y-4">
      <FileDropzone
        accept="image/jpeg,image/png,image/webp"
        files={file ? [file] : []}
        onFiles={onSelectFile}
        onRemoveFile={() => {
          setFile(null);
          setOutputBlob(null);
        }}
      />

      {file && origW > 0 && (
        <>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Original dimensions: {origW} × {origH} px
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Width (px)
              <input type="number" value={width} onChange={(e) => handleWidthChange(e.target.value)} className={inputCls} />
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Height (px)
              <input type="number" value={height} onChange={(e) => handleHeightChange(e.target.value)} className={inputCls} />
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Output Format
              <select value={format} onChange={(e) => setFormat(e.target.value)} className={inputCls}>
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/webp">WEBP</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 pb-2.5 cursor-pointer">
              <input type="checkbox" checked={lockRatio} onChange={(e) => setLockRatio(e.target.checked)} className="accent-blue-600 w-4 h-4" />
              Lock aspect ratio
            </label>
          </div>

          {format !== 'image/png' && (
            <label className="block max-w-xs space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Quality: {quality}%
              <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-blue-600" />
            </label>
          )}

          <div className="flex flex-wrap gap-2">
            {[
              { label: '50%', fn: () => handleWidthChange(String(Math.round(origW * 0.5))) },
              { label: '1280px wide', fn: () => handleWidthChange('1280') },
              { label: '1920px wide', fn: () => handleWidthChange('1920') },
              { label: '800×800', fn: () => { setLockRatio(false); setWidth('800'); setHeight('800'); } },
            ].map((p) => (
              <button key={p.label} type="button" onClick={p.fn} className={btnSecondary}>
                {p.label}
              </button>
            ))}
          </div>

          <button type="button" onClick={handleResize} className={btnPrimary}>
            Resize Image
          </button>
        </>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      {outputBlob && outputUrl && file && (
        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-[#1B263B]">
          <StatusBanner variant="success">
            Resized to {width} × {height} px ({formatBytes(outputBlob.size)}).
          </StatusBanner>
          <div className="checker-bg rounded-xl border border-slate-200 dark:border-[#1B263B] p-3 flex justify-center">
            <img src={outputUrl} alt="Resized preview" className="max-h-80 object-contain rounded" />
          </div>
          <button type="button" onClick={() => triggerBlobDownload(outputBlob, replaceFileExt(`${file.name.replace(/\.[^.]+$/, '')}-${width}x${height}`, ext))} className={btnPrimary}>
            <Download className="w-4 h-4" /> Download Resized Image
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. Image Cropper
// ============================================================================
function ImageCropperTool() {
  const [file, setFile] = useState<File | null>(null);
  const [nat, setNat] = useState({ w: 0, h: 0 });
  const [crop, setCrop] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sourceUrl = useObjectUrl(file);
  const outputUrl = useObjectUrl(outputBlob);

  const onSelectFile = async ([f]: File[]) => {
    setFile(f);
    setOutputBlob(null);
    setError(null);
    try {
      const { img, objectUrl } = await loadImageFromFile(f);
      setNat({ w: img.naturalWidth, h: img.naturalHeight });
      setCrop({ x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(objectUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load image.');
    }
  };

  const applyAspect = (ratio: number) => {
    if (!nat.w || !nat.h) return;
    let cw = nat.w;
    let ch = Math.round(cw / ratio);
    if (ch > nat.h) {
      ch = nat.h;
      cw = Math.round(ch * ratio);
    }
    setCrop({
      x: Math.round((nat.w - cw) / 2),
      y: Math.round((nat.h - ch) / 2),
      w: cw,
      h: ch,
    });
  };

  const handleCrop = async () => {
    if (!file) return;
    if (crop.w < 1 || crop.h < 1 || crop.x < 0 || crop.y < 0 || crop.x + crop.w > nat.w || crop.y + crop.h > nat.h) {
      setError('Crop box must stay inside the image boundaries.');
      return;
    }
    setError(null);
    let tempUrl = '';
    try {
      const loaded = await loadImageFromFile(file);
      tempUrl = loaded.objectUrl;
      const canvas = document.createElement('canvas');
      canvas.width = crop.w;
      canvas.height = crop.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.drawImage(loaded.img, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
      setOutputBlob(await canvasToBlob(canvas, 'image/png'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Crop failed.');
    } finally {
      if (tempUrl) URL.revokeObjectURL(tempUrl);
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      <FileDropzone
        accept="image/*"
        files={file ? [file] : []}
        onFiles={onSelectFile}
        onRemoveFile={() => {
          setFile(null);
          setOutputBlob(null);
        }}
      />

      {file && nat.w > 0 && (
        <>
          {sourceUrl && (
            <div className="flex justify-center rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-950/60 p-2 sm:p-3">
              <div className="relative inline-block max-w-full overflow-hidden">
                <img src={sourceUrl} alt="Crop guide preview" className="block max-h-[44vh] sm:max-h-80 w-auto object-contain select-none" />
                <div
                  className="pointer-events-none absolute border-2 border-blue-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
                  style={{
                    left: `${(crop.x / nat.w) * 100}%`,
                    top: `${(crop.y / nat.h) * 100}%`,
                    width: `${(crop.w / nat.w) * 100}%`,
                    height: `${(crop.h / nat.h) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Full', fn: () => setCrop({ x: 0, y: 0, w: nat.w, h: nat.h }) },
              { label: '1:1', fn: () => applyAspect(1) },
              { label: '4:3', fn: () => applyAspect(4 / 3) },
              { label: '16:9', fn: () => applyAspect(16 / 9) },
              { label: '9:16', fn: () => applyAspect(9 / 16) },
            ].map((p) => (
              <button key={p.label} type="button" onClick={p.fn} className={`${btnSecondary} px-3 py-1.5 text-xs`}>
                {p.label}
              </button>
            ))}
            <button type="button" onClick={handleCrop} className={`${btnPrimary} px-4 py-1.5 text-xs ml-auto`}>
              Crop Image
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Start X ({crop.x}px)
              <input type="number" min={0} max={nat.w - 1} value={crop.x} onChange={(e) => setCrop({ ...crop, x: Math.max(0, Number(e.target.value)) })} className={inputCls} />
            </label>
            <label className="space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Start Y ({crop.y}px)
              <input type="number" min={0} max={nat.h - 1} value={crop.y} onChange={(e) => setCrop({ ...crop, y: Math.max(0, Number(e.target.value)) })} className={inputCls} />
            </label>
            <label className="space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Width ({crop.w}px)
              <input type="number" min={1} max={nat.w} value={crop.w} onChange={(e) => setCrop({ ...crop, w: Math.max(1, Number(e.target.value)) })} className={inputCls} />
            </label>
            <label className="space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Height ({crop.h}px)
              <input type="number" min={1} max={nat.h} value={crop.h} onChange={(e) => setCrop({ ...crop, h: Math.max(1, Number(e.target.value)) })} className={inputCls} />
            </label>
          </div>
        </>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      {outputBlob && outputUrl && file && (
        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-[#1B263B]">
          <StatusBanner variant="success">Cropped to {crop.w} × {crop.h} px ({formatBytes(outputBlob.size)}).</StatusBanner>
          <div className="checker-bg rounded-xl border border-slate-200 dark:border-[#1B263B] p-3 flex justify-center">
            <img src={outputUrl} alt="Cropped output" className="max-h-80 object-contain rounded" />
          </div>
          <button type="button" onClick={() => triggerBlobDownload(outputBlob, replaceFileExt(`${file.name.replace(/\.[^.]+$/, '')}-cropped`, 'png'))} className={btnPrimary}>
            <Download className="w-4 h-4" /> Download Cropped PNG
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. Rotator, Flipper, Blur, Grayscale, Watermark
// ============================================================================
function ImageFilterTransformTool({ mode }: { mode: 'rotate' | 'flip' | 'blur' | 'grayscale' | 'watermark' }) {
  const [file, setFile] = useState<File | null>(null);
  const [angle, setAngle] = useState(90);
  const [flipH, setFlipH] = useState(true);
  const [flipV, setFlipV] = useState(false);
  const [blurPx, setBlurPx] = useState(8);
  const [contrast, setContrast] = useState(110);
  const [wmText, setWmText] = useState('SmartTools PK');
  const [wmColor, setWmColor] = useState('#ffffff');
  const [wmOpacity, setWmOpacity] = useState(45);
  const [wmSize, setWmSize] = useState(36);
  const [wmPosition, setWmPosition] = useState<'center' | 'bottom-right' | 'top-left' | 'tiled'>('bottom-right');
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const outputUrl = useObjectUrl(outputBlob);

  const apply = async () => {
    if (!file) return;
    setError(null);
    let tempUrl = '';
    try {
      const loaded = await loadImageFromFile(file);
      tempUrl = loaded.objectUrl;
      const img = loaded.img;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      if (mode === 'rotate') {
        const rad = (angle * Math.PI) / 180;
        const sin = Math.abs(Math.sin(rad));
        const cos = Math.abs(Math.cos(rad));
        canvas.width = Math.max(1, Math.round(img.naturalWidth * cos + img.naturalHeight * sin));
        canvas.height = Math.max(1, Math.round(img.naturalWidth * sin + img.naturalHeight * cos));
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(rad);
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      } else if (mode === 'flip') {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        ctx.translate(flipH ? canvas.width : 0, flipV ? canvas.height : 0);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, 0, 0);
      } else if (mode === 'blur') {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        ctx.filter = `blur(${blurPx}px)`;
        ctx.drawImage(img, 0, 0);
      } else if (mode === 'grayscale') {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        ctx.filter = `grayscale(100%) contrast(${contrast}%)`;
        ctx.drawImage(img, 0, 0);
      } else {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        ctx.drawImage(img, 0, 0);
        ctx.save();
        ctx.globalAlpha = wmOpacity / 100;
        ctx.fillStyle = wmColor;
        const fontSize = Math.max(12, Math.round((wmSize / 1000) * Math.max(canvas.width, 400)));
        ctx.font = `700 ${fontSize}px sans-serif`;
        const text = wmText || 'Watermark';
        if (wmPosition === 'tiled') {
          ctx.rotate((-24 * Math.PI) / 180);
          const stepX = Math.max(180, ctx.measureText(text).width + 80);
          const stepY = fontSize * 3.5;
          for (let y = -canvas.height; y < canvas.height * 2; y += stepY) {
            for (let x = -canvas.width; x < canvas.width * 2; x += stepX) {
              ctx.fillText(text, x, y);
            }
          }
        } else if (wmPosition === 'center') {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, canvas.width / 2, canvas.height / 2);
        } else if (wmPosition === 'top-left') {
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(text, fontSize * 0.6, fontSize * 0.6);
        } else {
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillText(text, canvas.width - fontSize * 0.6, canvas.height - fontSize * 0.6);
        }
        ctx.restore();
      }

      setOutputBlob(await canvasToBlob(canvas, 'image/png'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Processing failed.');
    } finally {
      if (tempUrl) URL.revokeObjectURL(tempUrl);
    }
  };

  useEffect(() => {
    if (file) {
      void apply();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, angle, flipH, flipV, blurPx, contrast, wmText, wmColor, wmOpacity, wmSize, wmPosition]);

  return (
    <div className="space-y-3 sm:space-y-4">
      <FileDropzone
        accept="image/*"
        files={file ? [file] : []}
        onFiles={([f]) => {
          setFile(f);
          setOutputBlob(null);
        }}
        onRemoveFile={() => {
          setFile(null);
          setOutputBlob(null);
        }}
      />

      {outputBlob && outputUrl && file && (
        <div className="checker-bg rounded-xl border border-slate-200 dark:border-[#1B263B] p-2 flex justify-center">
          <img src={outputUrl} alt="Edited image preview" className="max-h-[46vh] sm:max-h-96 object-contain rounded" />
        </div>
      )}

      {file && mode === 'rotate' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {[90, 180, 270, -90].map((deg) => (
              <button key={deg} type="button" onClick={() => setAngle(deg)} className={`${deg === angle ? btnPrimary : btnSecondary} px-3 py-1.5 text-xs`}>
                {deg}°
              </button>
            ))}
          </div>
          <label className="block max-w-md text-xs font-medium text-slate-600 dark:text-slate-300 space-y-0.5">
            Angle: <span className="tabular-nums font-semibold text-slate-900 dark:text-white">{angle}°</span>
            <input type="range" min={-180} max={180} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="w-full accent-blue-600" />
          </label>
        </div>
      )}

      {file && mode === 'flip' && (
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={flipH} onChange={(e) => setFlipH(e.target.checked)} className="accent-blue-600 w-4 h-4" />
            Flip Horizontal
          </label>
          <label className="flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={flipV} onChange={(e) => setFlipV(e.target.checked)} className="accent-blue-600 w-4 h-4" />
            Flip Vertical
          </label>
        </div>
      )}

      {file && mode === 'blur' && (
        <label className="block max-w-md text-xs font-medium text-slate-600 dark:text-slate-300 space-y-0.5">
          Blur Strength: <span className="tabular-nums font-semibold text-slate-900 dark:text-white">{blurPx}px</span>
          <input type="range" min={1} max={40} value={blurPx} onChange={(e) => setBlurPx(Number(e.target.value))} className="w-full accent-blue-600" />
        </label>
      )}

      {file && mode === 'grayscale' && (
        <label className="block max-w-md text-xs font-medium text-slate-600 dark:text-slate-300 space-y-0.5">
          Contrast: <span className="tabular-nums font-semibold text-slate-900 dark:text-white">{contrast}%</span>
          <input type="range" min={60} max={200} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-blue-600" />
        </label>
      )}

      {file && mode === 'watermark' && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <label className="sm:col-span-2 space-y-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Watermark Text
            <input type="text" value={wmText} onChange={(e) => setWmText(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Position
            <select value={wmPosition} onChange={(e) => setWmPosition(e.target.value as typeof wmPosition)} className={inputCls}>
              <option value="bottom-right">Bottom Right</option>
              <option value="top-left">Top Left</option>
              <option value="center">Center</option>
              <option value="tiled">Tiled Diagonal</option>
            </select>
          </label>
          <label className="space-y-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Opacity ({wmOpacity}%)
            <input type="range" min={5} max={100} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full accent-blue-600 mt-1" />
          </label>
          <div className="flex items-end gap-2">
            <label className="space-y-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Color
              <input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} className="h-9 w-11 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent cursor-pointer" />
            </label>
            <label className="flex-1 space-y-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Size ({wmSize})
              <input type="range" min={16} max={120} value={wmSize} onChange={(e) => setWmSize(Number(e.target.value))} className="w-full accent-blue-600 mt-1" />
            </label>
          </div>
        </div>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      {outputBlob && outputUrl && file && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => triggerBlobDownload(outputBlob, replaceFileExt(`${file.name.replace(/\.[^.]+$/, '')}-${mode}`, 'png'))} className={`${btnPrimary} px-4 py-2 text-xs sm:text-sm`}>
            <Download className="w-4 h-4" /> Download PNG ({formatBytes(outputBlob.size)})
          </button>
          <button type="button" onClick={() => { setFile(null); setOutputBlob(null); }} className={`${btnSecondary} px-3 py-2 text-xs sm:text-sm`}>
            <RotateCcw className="w-4 h-4" /> Clear
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 5. Image to Base64 & Base64 to Image
// ============================================================================
function ImageToBase64Tool() {
  const [file, setFile] = useState<File | null>(null);
  const [dataUri, setDataUri] = useState('');
  const [mode, setMode] = useState<'uri' | 'raw' | 'html' | 'css'>('uri');

  const onFile = ([f]: File[]) => {
    setFile(f);
    const reader = new FileReader();
    reader.onload = () => setDataUri(String(reader.result || ''));
    reader.readAsDataURL(f);
  };

  const formatted = !dataUri
    ? ''
    : mode === 'uri'
    ? dataUri
    : mode === 'raw'
    ? dataUri.split(',')[1] || ''
    : mode === 'html'
    ? `<img src="${dataUri}" alt="${file?.name || 'image'}" />`
    : `background-image: url("${dataUri}");`;

  return (
    <div className="space-y-5">
      <FileDropzone accept="image/*" maxSizeMB={10} files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setDataUri(''); }} />
      {dataUri && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(['uri', 'raw', 'html', 'css'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={mode === m ? btnPrimary : btnSecondary}>
                  {m === 'uri' ? 'Data URI' : m === 'raw' ? 'Raw Base64' : m === 'html' ? 'HTML Tag' : 'CSS Background'}
                </button>
              ))}
            </div>
            <CopyButton value={formatted} label="Copy Output" />
          </div>
          <textarea
            readOnly
            value={formatted}
            rows={8}
            className="w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-3 font-mono text-xs text-slate-800 dark:text-slate-200"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Encoded length: {formatted.length.toLocaleString()} characters
          </p>
        </div>
      )}
    </div>
  );
}

function Base64ToImageTool() {
  const [input, setInput] = useState('');
  const [imgSrc, setImgSrc] = useState('');
  const [error, setError] = useState<string | null>(null);

  const decode = () => {
    setError(null);
    const trimmed = input.trim();
    if (!trimmed) {
      setError('Paste a Base64 string or Data URI first.');
      return;
    }
    const candidate = trimmed.startsWith('data:image/')
      ? trimmed
      : `data:image/png;base64,${trimmed.replace(/\s+/g, '')}`;
    setImgSrc(candidate);
  };

  return (
    <div className="space-y-5">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste data:image/png;base64,... or raw Base64 image data"
        rows={6}
        className="w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
      />
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={decode} className={btnPrimary}>Preview Image</button>
        <button type="button" onClick={() => { setInput(''); setImgSrc(''); setError(null); }} className={btnSecondary}>Clear</button>
      </div>
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {imgSrc && (
        <div className="space-y-4">
          <div className="checker-bg rounded-xl border border-slate-200 dark:border-[#1B263B] p-4 flex justify-center">
            <img
              src={imgSrc}
              alt="Decoded Base64 result"
              className="max-h-80 object-contain rounded"
              onError={() => {
                setImgSrc('');
                setError('Invalid Base64 image data. Verify the string is a valid encoded image.');
              }}
            />
          </div>
          <button type="button" onClick={() => triggerDataUrlDownload(imgSrc, 'decoded-image.png')} className={btnPrimary}>
            <Download className="w-4 h-4" /> Download Image
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 6. Image Color Picker
// ============================================================================
function rgbToHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}
function rgbToHsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

function ImageColorPickerTool() {
  const [file, setFile] = useState<File | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selected, setSelected] = useState<{ hex: string; rgb: string; hsl: string } | null>(null);
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    if (!file || !canvasRef.current) return;
    let url = '';
    loadImageFromFile(file).then(({ img, objectUrl }) => {
      url = objectUrl;
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx?.drawImage(img, 0, 0);
      URL.revokeObjectURL(objectUrl);
    }).catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [file]);

  const sampleAt = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width)));
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height)));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
    const hex = rgbToHex(r, g, b);
    setSelected({ hex, rgb: `rgb(${r}, ${g}, ${b})`, hsl: rgbToHsl(r, g, b) });
    setHistory((prev) => [hex, ...prev.filter((c) => c !== hex)].slice(0, 12));
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="image/*" files={file ? [file] : []} onFiles={([f]) => setFile(f)} onRemoveFile={() => { setFile(null); setSelected(null); }} />
      {file && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-950/40 p-3 flex justify-center">
            <canvas ref={canvasRef} onClick={sampleAt} className="max-h-[420px] max-w-full w-auto h-auto cursor-crosshair rounded" />
          </div>
          <div className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Click anywhere on the image to sample a pixel color.</p>
            {selected && (
              <div className="space-y-3 rounded-xl border border-slate-200 dark:border-[#1B263B] p-4 bg-slate-50 dark:bg-[#0A101D]">
                <div className="h-20 rounded-lg border border-black/10" style={{ backgroundColor: selected.hex }} />
                {[
                  { label: 'HEX', val: selected.hex },
                  { label: 'RGB', val: selected.rgb },
                  { label: 'HSL', val: selected.hsl },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-slate-500 mr-2">{row.label}</span>
                      <span className="font-mono font-medium text-slate-900 dark:text-white">{row.val}</span>
                    </div>
                    <CopyButton value={row.val} size="xs" label="Copy" />
                  </div>
                ))}
              </div>
            )}
            {history.length > 0 && (
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">Sampled Swatches</p>
                <div className="grid grid-cols-6 gap-2">
                  {history.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      onClick={() => navigator.clipboard?.writeText(hex)}
                      className="h-8 rounded-md border border-slate-200 dark:border-[#1B263B] cursor-pointer"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 7. Image Metadata Viewer
// ============================================================================
function ImageMetadataViewerTool() {
  const [info, setInfo] = useState<{ basic: ExifEntry[]; exif: ExifEntry[] } | null>(null);
  const [file, setFile] = useState<File | null>(null);

  const onFile = async ([f]: File[]) => {
    setFile(f);
    const { img, objectUrl } = await loadImageFromFile(f);
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const g = gcd(img.naturalWidth, img.naturalHeight);
    const basic: ExifEntry[] = [
      { label: 'File Name', value: f.name },
      { label: 'File Size', value: `${formatBytes(f.size)} (${f.size.toLocaleString()} bytes)` },
      { label: 'MIME Type', value: f.type || 'Unknown' },
      { label: 'Dimensions', value: `${img.naturalWidth} × ${img.naturalHeight} px` },
      { label: 'Megapixels', value: `${((img.naturalWidth * img.naturalHeight) / 1e6).toFixed(2)} MP` },
      { label: 'Aspect Ratio', value: `${Math.round(img.naturalWidth / g)}:${Math.round(img.naturalHeight / g)}` },
      { label: 'Last Modified', value: new Date(f.lastModified).toLocaleString() },
    ];
    URL.revokeObjectURL(objectUrl);

    const buf = await f.arrayBuffer();
    const exif = f.type === 'image/jpeg' || /\.jpe?g$/i.test(f.name) ? parseJpegExif(buf) : [];
    setInfo({ basic, exif });
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="image/*" files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setInfo(null); }} />
      {info && (
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">File Properties</h3>
            <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
              {info.basic.map((e) => (
                <div key={e.label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">{e.label}</dt>
                  <dd className="font-mono text-right text-slate-900 dark:text-slate-100 truncate">{e.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">JPEG EXIF Tags</h3>
            {info.exif.length === 0 ? (
              <StatusBanner variant="info">
                No embedded JPEG EXIF tags found in this image (common for PNG, WEBP, screenshots, or stripped social media photos).
              </StatusBanner>
            ) : (
              <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
                {info.exif.map((e, idx) => (
                  <div key={`${e.label}-${idx}`} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                    <dt className="text-slate-500 dark:text-slate-400 shrink-0">{e.label}</dt>
                    <dd className="font-mono text-right text-slate-900 dark:text-slate-100 truncate">{e.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 8. Multiple Image Resizer (Batch + ZIP)
// ============================================================================
function MultipleImageResizerTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [maxWidth, setMaxWidth] = useState(1280);
  const [format, setFormat] = useState('image/jpeg');
  const [quality, setQuality] = useState(85);
  const [progress, setProgress] = useState<string | null>(null);
  const [results, setResults] = useState<{ name: string; blob: Blob; origSize: number }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const runBatch = async () => {
    if (files.length === 0) return;
    setError(null);
    setResults([]);
    const out: { name: string; blob: Blob; origSize: number }[] = [];
    const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        setProgress(`Resizing ${i + 1} of ${files.length}: ${f.name}`);
        const { img, objectUrl } = await loadImageFromFile(f);
        const scale = Math.min(1, maxWidth / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable.');
        if (format === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(objectUrl);
        const blob = await canvasToBlob(canvas, format, format === 'image/png' ? undefined : quality / 100);
        out.push({ name: replaceFileExt(f.name, ext), blob, origSize: f.size });
      }
      setResults(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Batch resize failed.');
    } finally {
      setProgress(null);
    }
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    results.forEach((r) => zip.file(r.name, r.blob));
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerBlobDownload(zipBlob, 'resized-images.zip');
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        accept="image/jpeg,image/png,image/webp"
        multiple
        maxSizeMB={25}
        label="Drop multiple images (up to 25 recommended)"
        files={files}
        onFiles={(incoming) => {
          setFiles((prev) => [...prev, ...incoming].slice(0, 25));
          setResults([]);
        }}
        onRemoveFile={(idx) => setFiles((prev) => prev.filter((_, i) => i !== idx))}
        onClear={() => { setFiles([]); setResults([]); }}
      />

      {files.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3 items-end">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Max Width (px)
            <input type="number" min={64} max={4000} value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value) || 1280)} className={inputCls} />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Output Format
            <select value={format} onChange={(e) => setFormat(e.target.value)} className={inputCls}>
              <option value="image/jpeg">JPG</option>
              <option value="image/webp">WEBP</option>
              <option value="image/png">PNG</option>
            </select>
          </label>
          {format !== 'image/png' && (
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Quality ({quality}%)
              <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-blue-600 mt-2" />
            </label>
          )}
        </div>
      )}

      {files.length > 0 && (
        <button type="button" onClick={runBatch} disabled={!!progress} className={btnPrimary}>
          {progress || `Resize ${files.length} Image${files.length === 1 ? '' : 's'}`}
        </button>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      {results.length > 0 && (
        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-[#1B263B]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {results.length} resized images ready
            </p>
            <button type="button" onClick={downloadZip} className={btnPrimary}>
              <Download className="w-4 h-4" /> Download All as ZIP
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B]">
            {results.map((r) => (
              <div key={r.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="truncate text-slate-900 dark:text-slate-100">{r.name}</span>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs text-slate-500 tabular-nums">
                    {formatBytes(r.origSize)} → {formatBytes(r.blob.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(r.blob, r.name)}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ImageToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'jpg-to-png':
    case 'png-to-jpg':
    case 'webp-to-jpg':
    case 'jpg-to-webp':
    case 'png-to-webp':
    case 'image-compressor':
    case 'image-converter':
      return <ImageConvertCompressTool slug={slug} />;
    case 'image-resizer':
      return <ImageResizerTool />;
    case 'image-cropper':
      return <ImageCropperTool />;
    case 'image-rotator':
      return <ImageFilterTransformTool mode="rotate" />;
    case 'image-flipper':
      return <ImageFilterTransformTool mode="flip" />;
    case 'image-blur-tool':
      return <ImageFilterTransformTool mode="blur" />;
    case 'image-grayscale':
      return <ImageFilterTransformTool mode="grayscale" />;
    case 'image-watermark-tool':
      return <ImageFilterTransformTool mode="watermark" />;
    case 'image-to-base64':
      return <ImageToBase64Tool />;
    case 'base64-to-image':
      return <Base64ToImageTool />;
    case 'image-color-picker':
      return <ImageColorPickerTool />;
    case 'image-metadata-viewer':
      return <ImageMetadataViewerTool />;
    case 'multiple-image-resizer':
      return <MultipleImageResizerTool />;
    case 'image-background-remover':
      return <ImageBackgroundRemoverTool />;
    case 'image-object-remover':
      return <ImageObjectRemoverTool />;
    default:
      return <ImageConvertCompressTool slug="image-converter" />;
  }
}
