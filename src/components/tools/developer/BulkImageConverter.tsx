import { type DragEvent, useEffect, useRef, useState } from 'react';

type OutputFormat = 'webp' | 'avif' | 'png' | 'jpeg';

interface FormatOption {
  id: OutputFormat;
  label: string;
  mime: string;
  ext: string;
  lossy: boolean;
}

interface QueueItem {
  id: string;
  file: File;
  originalSize: number;
  width: number | null;
  height: number | null;
  status: 'pending' | 'converting' | 'done' | 'error';
  outputBlob: Blob | null;
  outputUrl: string | null;
  outputSize: number | null;
  outputMime: string | null;
  outputName: string | null;
  usedWorker: boolean;
  error: string | null;
}

const FORMAT_OPTIONS: FormatOption[] = [
  { id: 'webp', label: 'WebP', mime: 'image/webp', ext: 'webp', lossy: true },
  { id: 'avif', label: 'AVIF', mime: 'image/avif', ext: 'avif', lossy: true },
  { id: 'png', label: 'PNG', mime: 'image/png', ext: 'png', lossy: false },
  { id: 'jpeg', label: 'JPG', mime: 'image/jpeg', ext: 'jpg', lossy: true },
];

// Inline Web Worker code using OffscreenCanvas + createImageBitmap (zero extra files required)
const WORKER_SCRIPT = `
self.onmessage = async (event) => {
  const { id, file, mime, quality, fillWhite } = event.data;
  let bitmap = null;
  try {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
      throw new Error('OFFSCREEN_UNSUPPORTED');
    }
    bitmap = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('NO_2D_CONTEXT');
    if (fillWhite) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, bitmap.width, bitmap.height);
    }
    ctx.drawImage(bitmap, 0, 0);
    const blob = await canvas.convertToBlob({ type: mime, quality });
    self.postMessage({ id, ok: true, blob, width: canvas.width, height: canvas.height, actualMime: blob.type });
  } catch (err) {
    self.postMessage({ id, ok: false, error: err && err.message ? err.message : String(err) });
  } finally {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
  }
};
`;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

function getExtensionFromMime(mime: string, fallbackExt: string): string {
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/avif') return 'avif';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg') return 'jpg';
  return fallbackExt;
}

function convertOnMainThread(
  file: File,
  mime: string,
  quality: number,
  fillWhite: boolean,
): Promise<{ blob: Blob; width: number; height: number; actualMime: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not initialize 2D canvas context.');
        if (fillWhite) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(objectUrl);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Browser failed to encode the output image.'));
              return;
            }
            resolve({
              blob,
              width: canvas.width,
              height: canvas.height,
              actualMime: blob.type || mime,
            });
          },
          mime,
          quality,
        );
      } catch (e) {
        URL.revokeObjectURL(objectUrl);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image file.'));
    };
    img.src = objectUrl;
  });
}

function convertWithWorker(
  worker: Worker,
  id: string,
  file: File,
  mime: string,
  quality: number,
  fillWhite: boolean,
): Promise<{ blob: Blob; width: number; height: number; actualMime: string }> {
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.id !== id) return;
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      if (event.data.ok) {
        resolve({
          blob: event.data.blob,
          width: event.data.width,
          height: event.data.height,
          actualMime: event.data.actualMime || mime,
        });
      } else {
        reject(new Error(event.data.error || 'Worker conversion failed'));
      }
    };
    const onError = (err: ErrorEvent) => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      reject(new Error(err.message || 'Worker error'));
    };
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.postMessage({ id, file, mime, quality, fillWhite });
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function BulkImageConverter() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [format, setFormat] = useState<OutputFormat>('webp');
  const [quality, setQuality] = useState<number>(82);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [avifNote, setAvifNote] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const workerUrlRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync SEO metadata when mounted standalone
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Free Bulk Image Converter - WebP, AVIF, PNG, JPG';

    let metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') ?? null;
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute(
      'content',
      'Convert multiple images to WebP, AVIF, PNG or JPG instantly in browser. Private, fast, and free.',
    );

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc !== null) {
        metaDesc.setAttribute('content', prevDesc);
      }
    };
  }, []);

  // Cleanup inline Web Worker & preview object URLs on unmount
  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      if (workerUrlRef.current) URL.revokeObjectURL(workerUrlRef.current);
      setItems((prev) => {
        prev.forEach((it) => {
          if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
        });
        return prev;
      });
    };
  }, []);

  const getWorker = (): Worker | null => {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
    if (!workerRef.current) {
      const blob = new Blob([WORKER_SCRIPT], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      workerUrlRef.current = url;
      workerRef.current = new Worker(url);
    }
    return workerRef.current;
  };

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (incoming.length === 0) return;

    const newItems: QueueItem[] = incoming.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      file,
      originalSize: file.size,
      width: null,
      height: null,
      status: 'pending',
      outputBlob: null,
      outputUrl: null,
      outputSize: null,
      outputMime: null,
      outputName: null,
      usedWorker: false,
      error: null,
    }));

    setItems((prev) => [...prev, ...newItems]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleConvertAll = async () => {
    if (items.length === 0 || isProcessing) return;
    setIsProcessing(true);
    setAvifNote(null);
    showToast('🔄 Converting...');

    const opt = FORMAT_OPTIONS.find((f) => f.id === format)!;
    const normalizedQuality = Math.max(0, Math.min(1, quality / 100));
    const fillWhite = opt.id === 'jpeg';
    const worker = getWorker();
    let warnedFallback = false;
    let successCount = 0;

    for (const current of items) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === current.id ? { ...it, status: 'converting', error: null } : it,
        ),
      );

      try {
        let result: { blob: Blob; width: number; height: number; actualMime: string };
        let usedWorker = false;

        if (worker) {
          try {
            result = await convertWithWorker(
              worker,
              current.id,
              current.file,
              opt.mime,
              normalizedQuality,
              fillWhite,
            );
            usedWorker = true;
          } catch {
            await new Promise((r) => setTimeout(r, 0));
            result = await convertOnMainThread(current.file, opt.mime, normalizedQuality, fillWhite);
          }
        } else {
          await new Promise((r) => setTimeout(r, 0));
          result = await convertOnMainThread(current.file, opt.mime, normalizedQuality, fillWhite);
        }

        if (opt.id === 'avif' && result.actualMime !== 'image/avif' && !warnedFallback) {
          warnedFallback = true;
          setAvifNote(
            `This browser does not support native AVIF encoding yet, so output fell back to ${result.actualMime.replace('image/', '').toUpperCase()}. Try WebP for best compatibility.`,
          );
        }

        const realExt = getExtensionFromMime(result.actualMime, opt.ext);
        const outputName = `${stripExtension(current.file.name)}.${realExt}`;
        const outputUrl = URL.createObjectURL(result.blob);

        setItems((prev) =>
          prev.map((it) => {
            if (it.id !== current.id) return it;
            if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
            return {
              ...it,
              status: 'done',
              width: result.width,
              height: result.height,
              outputBlob: result.blob,
              outputUrl,
              outputSize: result.blob.size,
              outputMime: result.actualMime,
              outputName,
              usedWorker,
              error: null,
            };
          }),
        );
        successCount += 1;
      } catch (e) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === current.id
              ? {
                  ...it,
                  status: 'error',
                  error: e instanceof Error ? e.message : 'Conversion failed.',
                }
              : it,
          ),
        );
      }
    }

    setIsProcessing(false);
    if (successCount > 0) {
      showToast(`✅ Converted ${successCount} image${successCount === 1 ? '' : 's'}!`);
    }
  };

  const handleDownloadZip = async () => {
    const doneItems = items.filter((it) => it.status === 'done' && it.outputBlob && it.outputName);
    if (doneItems.length === 0 || isZipping) return;
    setIsZipping(true);
    showToast('🔄 Creating ZIP...');
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const usedNames = new Map<string, number>();

      for (const item of doneItems) {
        let filename = item.outputName!;
        const count = usedNames.get(filename) ?? 0;
        if (count > 0) {
          const dot = filename.lastIndexOf('.');
          filename =
            dot > 0
              ? `${filename.slice(0, dot)}-${count + 1}${filename.slice(dot)}`
              : `${filename}-${count + 1}`;
        }
        usedNames.set(item.outputName!, count + 1);
        zip.file(filename, item.outputBlob!);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(zipBlob, `converted-images-${format}.zip`);
      showToast('💾 Downloaded ZIP!');
    } finally {
      setIsZipping(false);
    }
  };

  const handleRemove = (id: string) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target?.outputUrl) URL.revokeObjectURL(target.outputUrl);
      return prev.filter((it) => it.id !== id);
    });
  };

  const handleClear = () => {
    items.forEach((it) => {
      if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
    });
    setItems([]);
    setAvifNote(null);
    showToast('🗑️ Queue cleared!');
  };

  const selectedFormat = FORMAT_OPTIONS.find((f) => f.id === format)!;
  const doneCount = items.filter((it) => it.status === 'done').length;
  const totalOrig = items.reduce((sum, it) => sum + it.originalSize, 0);
  const totalOut = items.reduce((sum, it) => sum + (it.outputSize ?? 0), 0);
  const totalSavedPct =
    doneCount > 0 && totalOrig > 0 ? ((totalOrig - totalOut) / totalOrig) * 100 : 0;

  return (
    <div className="[--primary-color:#059669] dark:[--primary-color:#10b981] [--bg-dark:#F4F6F9] dark:[--bg-dark:#090C10] [--text-main:#0F172A] dark:[--text-main:#F3F6F9] [--border-radius:0.75rem] min-h-screen bg-[var(--bg-dark)] text-[var(--text-main)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Header */}
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary-color)]">
            Developer Tools · Canvas API + Web Workers
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-main)]">
            Free Bulk Image Converter - WebP, AVIF, PNG, JPG
          </h1>
          <p className="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Convert multiple images to WebP, AVIF, PNG, or JPG instantly in your browser using OffscreenCanvas Web Workers. Private, fast, free, and zero server uploads.
          </p>
        </header>

        {/* Controls Bar */}
        <div className="rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-5">
          <div className="grid gap-5 md:grid-cols-12 items-end">
            {/* Output Format Selector */}
            <div className="md:col-span-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Output Format
              </p>
              <div className="grid grid-cols-4 gap-2">
                {FORMAT_OPTIONS.map((opt) => {
                  const active = format === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`h-10 rounded-lg border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-200 hover:border-emerald-400/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quality Slider */}
            <div className="md:col-span-4 space-y-2">
              <div className="flex justify-between text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <label htmlFor="bic-quality">Quality</label>
                <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                  {selectedFormat.lossy ? `${quality}%` : 'Lossless (PNG)'}
                </span>
              </div>
              <input
                id="bic-quality"
                type="range"
                min={0}
                max={100}
                disabled={!selectedFormat.lossy}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="h-10 w-full accent-emerald-600 cursor-pointer disabled:opacity-40"
              />
            </div>

            {/* Primary Actions */}
            <div className="md:col-span-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleConvertAll}
                disabled={items.length === 0 || isProcessing}
                className="h-10 flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {isProcessing ? 'Converting...' : `Convert All (${items.length})`}
              </button>
            </div>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-slate-300 dark:border-[#22304A] bg-slate-50/70 dark:bg-[#0A101D] hover:border-emerald-500/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Drag &amp; Drop Multiple Images Here
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Or click to browse files (PNG, JPG, WebP, AVIF, GIF, BMP). Processed 100% locally in your browser.
            </p>
          </div>
        </div>

        {/* AVIF Fallback Warning */}
        {avifNote && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/25 px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-300"
          >
            {avifNote}
          </div>
        )}

        {/* Queue Summary & Download ZIP */}
        {items.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] px-4 py-3">
            <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 tabular-nums">
              <strong>{doneCount}</strong> of <strong>{items.length}</strong> converted
              {doneCount > 0 && (
                <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                  ({formatBytes(totalOrig)} → {formatBytes(totalOut)},{' '}
                  {totalSavedPct >= 0
                    ? `${totalSavedPct.toFixed(1)}% saved`
                    : `${Math.abs(totalSavedPct).toFixed(1)}% larger`}
                  )
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={doneCount === 0 || isZipping}
                className="rounded-lg bg-slate-900 dark:bg-emerald-500/20 dark:border dark:border-emerald-400/50 hover:bg-slate-800 dark:hover:bg-emerald-500/30 px-4 py-2 text-xs sm:text-sm font-semibold text-white dark:text-emerald-200 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {isZipping ? 'Creating ZIP...' : `Download All as ZIP (${doneCount})`}
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/20 hover:bg-rose-100 px-3.5 py-2 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300 cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
        )}

        {/* Batch Queue Table */}
        {items.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="border-b border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">File</th>
                    <th className="px-4 py-3 text-right font-semibold">Original</th>
                    <th className="px-4 py-3 text-right font-semibold">Converted</th>
                    <th className="px-4 py-3 text-left font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1B263B]">
                  {items.map((item) => {
                    const diffPct =
                      item.outputSize !== null && item.originalSize > 0
                        ? ((item.originalSize - item.outputSize) / item.originalSize) * 100
                        : null;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-[#111827]/50">
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white max-w-[260px] truncate">
                          {item.file.name}
                          {item.width && item.height && (
                            <span className="ml-2 text-xs text-slate-400 tabular-nums">
                              {item.width}×{item.height}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatBytes(item.originalSize)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                          {item.outputSize !== null ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatBytes(item.outputSize)}{' '}
                              {diffPct !== null && (
                                <span className="text-xs opacity-80">
                                  ({diffPct >= 0 ? `-${diffPct.toFixed(0)}%` : `+${Math.abs(diffPct).toFixed(0)}%`})
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {item.status === 'pending' && (
                            <span className="text-xs font-medium text-slate-500">Queued</span>
                          )}
                          {item.status === 'converting' && (
                            <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">Converting...</span>
                          )}
                          {item.status === 'done' && (
                            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              Done ({item.usedWorker ? 'Worker' : 'Canvas'})
                            </span>
                          )}
                          {item.status === 'error' && (
                            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400" title={item.error ?? ''}>
                              Error
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          {item.status === 'done' && item.outputBlob && item.outputName && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerDownload(item.outputBlob!, item.outputName!);
                                showToast('💾 Downloaded!');
                              }}
                              className="text-xs font-semibold text-[var(--primary-color)] hover:underline cursor-pointer"
                            >
                              Download
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemove(item.id)}
                            className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Toast Notification (2s auto-dismiss) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-[var(--border-radius)] border border-emerald-500/40 bg-slate-900 dark:bg-[#11161D] px-4 py-2.5 text-sm font-semibold text-white shadow-xl pointer-events-none whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
