import JSZip from 'jszip';
import { ArrowDown, ArrowUp, Download, RotateCw, Trash2 } from 'lucide-react';
import { PDFDocument, degrees } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useState } from 'react';
import { formatBytes, replaceFileExt, triggerBlobDownload } from '../../../utils/format';
import { ComingSoonPanel } from '../../ui/ComingSoonPanel';
import { FileDropzone } from '../../ui/FileDropzone';
import { StatusBanner } from '../../ui/StatusBanner';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';
const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';

function parsePageRange(spec: string, totalPages: number): number[] {
  const result: number[] = [];
  const parts = spec.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-').map((s) => s.trim());
      const a = parseInt(aStr, 10);
      const b = parseInt(bStr, 10);
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b > totalPages || a > b) {
        throw new Error(`Invalid range "${part}". Must be between 1 and ${totalPages}.`);
      }
      for (let p = a; p <= b; p++) result.push(p - 1);
    } else {
      const p = parseInt(part, 10);
      if (!Number.isInteger(p) || p < 1 || p > totalPages) {
        throw new Error(`Invalid page "${part}". Must be between 1 and ${totalPages}.`);
      }
      result.push(p - 1);
    }
  }
  return Array.from(new Set(result));
}

function pdfBytesToBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });
}

// 1. PDF Merge
function PdfMergeTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const move = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const merge = async () => {
    if (files.length < 2) {
      setError('Select at least 2 PDF files to merge.');
      return;
    }
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const merged = await PDFDocument.create();
      let totalPages = 0;
      for (const f of files) {
        const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: false });
        const copied = await merged.copyPages(doc, doc.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
        totalPages += copied.length;
      }
      const bytes = await merged.save();
      triggerBlobDownload(pdfBytesToBlob(bytes), 'merged-document.pdf');
      setStatus(`Merged ${files.length} files (${totalPages} total pages, ${formatBytes(bytes.byteLength)}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to merge PDFs. Ensure files are not password-protected.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        accept="application/pdf,.pdf"
        multiple
        maxSizeMB={50}
        label="Drop 2 or more PDF files to merge"
        files={files}
        onFiles={(incoming) => setFiles((prev) => [...prev, ...incoming])}
        onRemoveFile={(i) => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
        onClear={() => setFiles([])}
      />

      {files.length > 1 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Merge order (top to bottom):</p>
          <div className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B]">
            {files.map((f, i) => (
              <div key={`${f.name}-${i}`} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                <span className="truncate text-slate-900 dark:text-slate-100 tabular-nums">
                  {i + 1}. {f.name}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="p-1 text-slate-400 hover:text-blue-500 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === files.length - 1} aria-label="Move down" className="p-1 text-slate-400 hover:text-blue-500 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {status && <StatusBanner variant="success">{status}</StatusBanner>}

      <button type="button" onClick={merge} disabled={busy || files.length < 2} className={btnPrimary}>
        <Download className="w-4 h-4" /> {busy ? 'Merging...' : 'Merge & Download PDF'}
      </button>
    </div>
  );
}

// 2. PDF Split & Extractor
function PdfSplitExtractTool({ mode }: { mode: 'split' | 'extract' }) {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [range, setRange] = useState('1');
  const [splitAll, setSplitAll] = useState(mode === 'split');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const onFile = async ([f]: File[]) => {
    setFile(f);
    setError(null);
    setStatus(null);
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer());
      const count = doc.getPageCount();
      setPageCount(count);
      setRange(count > 1 ? `1-${Math.min(2, count)}` : '1');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to read PDF.');
    }
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const src = await PDFDocument.load(await file.arrayBuffer());
      if (mode === 'split' && splitAll) {
        const zip = new JSZip();
        for (let i = 0; i < src.getPageCount(); i++) {
          const single = await PDFDocument.create();
          const [p] = await single.copyPages(src, [i]);
          single.addPage(p);
          const bytes = await single.save();
          zip.file(`page-${i + 1}.pdf`, bytes);
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        triggerBlobDownload(blob, replaceFileExt(`${file.name.replace(/\.pdf$/i, '')}-pages`, 'zip'));
        setStatus(`Split ${src.getPageCount()} pages into a ZIP archive.`);
      } else {
        const indices = parsePageRange(range, src.getPageCount());
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, indices);
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        triggerBlobDownload(pdfBytesToBlob(bytes), replaceFileExt(`${file.name.replace(/\.pdf$/i, '')}-extracted`, 'pdf'));
        setStatus(`Extracted ${indices.length} page(s) (${formatBytes(bytes.byteLength)}).`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="application/pdf,.pdf" maxSizeMB={50} files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setPageCount(0); }} />
      {file && pageCount > 0 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">Detected {pageCount} page(s).</p>
          {mode === 'split' && (
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input type="checkbox" checked={splitAll} onChange={(e) => setSplitAll(e.target.checked)} className="accent-blue-600 w-4 h-4" />
              Split every page into individual PDFs (ZIP download)
            </label>
          )}
          {(!splitAll || mode === 'extract') && (
            <label className="block max-w-md space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Page numbers / ranges (e.g. 1, 3, 5-8)
              <input type="text" value={range} onChange={(e) => setRange(e.target.value)} className={inputCls} />
            </label>
          )}
          <button type="button" onClick={run} disabled={busy} className={btnPrimary}>
            <Download className="w-4 h-4" /> {busy ? 'Processing...' : mode === 'split' && splitAll ? 'Split & Download ZIP' : 'Extract & Download PDF'}
          </button>
        </div>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {status && <StatusBanner variant="success">{status}</StatusBanner>}
    </div>
  );
}

// 3. PDF Compress (object stream optimization)
function PdfCompressTool() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; orig: number; next: number } | null>(null);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
      setResult({ blob: pdfBytesToBlob(bytes), orig: file.size, next: bytes.byteLength });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to optimize PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="application/pdf,.pdf" maxSizeMB={50} files={file ? [file] : []} onFiles={([f]) => { setFile(f); setResult(null); }} onRemoveFile={() => { setFile(null); setResult(null); }} />
      {file && (
        <button type="button" onClick={run} disabled={busy} className={btnPrimary}>
          {busy ? 'Optimizing...' : 'Optimize PDF Structure'}
        </button>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {result && file && (
        <div className="space-y-4">
          <StatusBanner variant={result.next < result.orig ? 'success' : 'info'}>
            Original: {formatBytes(result.orig)} → Re-saved: {formatBytes(result.next)}{' '}
            {result.next < result.orig
              ? `(${(((result.orig - result.next) / result.orig) * 100).toFixed(1)}% smaller)`
              : '(This PDF is already structurally compact.)'}
          </StatusBanner>
          <button type="button" onClick={() => triggerBlobDownload(result.blob, replaceFileExt(`${file.name.replace(/\.pdf$/i, '')}-optimized`, 'pdf'))} className={btnPrimary}>
            <Download className="w-4 h-4" /> Download Optimized PDF
          </button>
        </div>
      )}
    </div>
  );
}

// 4. PDF to JPG (pdfjs-dist)
function PdfToJpgTool() {
  const [file, setFile] = useState<File | null>(null);
  const [scale, setScale] = useState(1.5);
  const [quality, setQuality] = useState(88);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [pages, setPages] = useState<{ name: string; blob: Blob; url: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const clearPages = () => {
    pages.forEach((p) => URL.revokeObjectURL(p.url));
    setPages([]);
  };

  const render = async () => {
    if (!file) return;
    clearPages();
    setBusy(true);
    setError(null);
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data }).promise;
      const rendered: { name: string; blob: Blob; url: string }[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        setProgress(`Rendering page ${i} of ${pdf.numPages}...`);
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPG encode failed.'))), 'image/jpeg', quality / 100)
        );
        rendered.push({ name: `page-${i}.jpg`, blob, url: URL.createObjectURL(blob) });
      }
      setPages(rendered);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to render PDF pages.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    pages.forEach((p) => zip.file(p.name, p.blob));
    triggerBlobDownload(await zip.generateAsync({ type: 'blob' }), 'pdf-pages-jpg.zip');
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="application/pdf,.pdf" maxSizeMB={40} files={file ? [file] : []} onFiles={([f]) => { setFile(f); clearPages(); }} onRemoveFile={() => { setFile(null); clearPages(); }} />
      {file && (
        <div className="grid gap-4 sm:grid-cols-2 max-w-lg">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Resolution Scale
            <select value={scale} onChange={(e) => setScale(Number(e.target.value))} className={inputCls}>
              <option value={1}>1× (Fast / Compact)</option>
              <option value={1.5}>1.5× (Balanced)</option>
              <option value={2}>2× (High Resolution)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            JPG Quality: {quality}%
            <input type="range" min={40} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-blue-600 mt-2" />
          </label>
        </div>
      )}
      {file && (
        <button type="button" onClick={render} disabled={busy} className={btnPrimary}>
          {busy ? progress || 'Converting...' : 'Convert PDF to JPG'}
        </button>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {pages.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-900 dark:text-white">{pages.length} page image(s) generated</p>
            <button type="button" onClick={downloadZip} className={btnPrimary}>
              <Download className="w-4 h-4" /> Download All (ZIP)
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((p) => (
              <div key={p.name} className="rounded-xl border border-slate-200 dark:border-[#1B263B] p-3 space-y-2">
                <img src={p.url} alt={p.name} loading="lazy" decoding="async" className="w-full h-48 object-contain bg-white rounded" />
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 tabular-nums">{p.name} · {formatBytes(p.blob.size)}</span>
                  <button type="button" onClick={() => triggerBlobDownload(p.blob, p.name)} className="text-blue-600 dark:text-blue-400 font-medium hover:underline cursor-pointer">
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

// 5. JPG to PDF
function JpgToPdfTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [pageSize, setPageSize] = useState<'fit' | 'a4' | 'letter'>('a4');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const build = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const pdf = await PDFDocument.create();
      for (const f of files) {
        const bytes = await f.arrayBuffer();
        const isPng = f.type === 'image/png' || /\.png$/i.test(f.name);
        const img = isPng ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        if (pageSize === 'fit') {
          const p = pdf.addPage([img.width, img.height]);
          p.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        } else {
          const [pw, ph] = pageSize === 'a4' ? [595.28, 841.89] : [612, 792];
          const p = pdf.addPage([pw, ph]);
          const margin = 28;
          const availW = pw - margin * 2;
          const availH = ph - margin * 2;
          const ratio = Math.min(availW / img.width, availH / img.height);
          const drawW = img.width * ratio;
          const drawH = img.height * ratio;
          p.drawImage(img, { x: (pw - drawW) / 2, y: (ph - drawH) / 2, width: drawW, height: drawH });
        }
      }
      const out = await pdf.save();
      triggerBlobDownload(pdfBytesToBlob(out), 'images-to-pdf.pdf');
      setStatus(`Created PDF with ${files.length} page(s) (${formatBytes(out.byteLength)}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to build PDF. Ensure all images are valid JPG or PNG files.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        multiple
        files={files}
        onFiles={(incoming) => setFiles((prev) => [...prev, ...incoming])}
        onRemoveFile={(i) => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
        onClear={() => setFiles([])}
      />
      {files.length > 0 && (
        <div className="flex flex-wrap items-end gap-4">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Page Layout
            <select value={pageSize} onChange={(e) => setPageSize(e.target.value as typeof pageSize)} className={inputCls}>
              <option value="a4">A4 (Centered)</option>
              <option value="letter">US Letter (Centered)</option>
              <option value="fit">Fit to Image Size</option>
            </select>
          </label>
          <button type="button" onClick={build} disabled={busy} className={btnPrimary}>
            <Download className="w-4 h-4" /> {busy ? 'Building PDF...' : 'Create & Download PDF'}
          </button>
        </div>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {status && <StatusBanner variant="success">{status}</StatusBanner>}
    </div>
  );
}

// 6. PDF Rotate
function PdfRotateTool() {
  const [file, setFile] = useState<File | null>(null);
  const [angle, setAngle] = useState(90);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const run = async () => {
    if (!file) return;
    setError(null);
    setStatus(null);
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      doc.getPages().forEach((p) => {
        const current = p.getRotation().angle;
        p.setRotation(degrees((current + angle) % 360));
      });
      const bytes = await doc.save();
      triggerBlobDownload(pdfBytesToBlob(bytes), replaceFileExt(`${file.name.replace(/\.pdf$/i, '')}-rotated`, 'pdf'));
      setStatus(`Rotated all ${doc.getPageCount()} pages by ${angle}°.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Rotation failed.');
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="application/pdf,.pdf" maxSizeMB={50} files={file ? [file] : []} onFiles={([f]) => setFile(f)} onRemoveFile={() => setFile(null)} />
      {file && (
        <div className="flex flex-wrap items-center gap-3">
          {[90, 180, 270].map((a) => (
            <button key={a} type="button" onClick={() => setAngle(a)} className={angle === a ? btnPrimary : btnSecondary}>
              {a}° Clockwise
            </button>
          ))}
          <button type="button" onClick={run} className={btnPrimary}>
            <Download className="w-4 h-4" /> Save Rotated PDF
          </button>
        </div>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {status && <StatusBanner variant="success">{status}</StatusBanner>}
    </div>
  );
}

// 7. PDF Page Organizer
function PdfOrganizerTool() {
  const [file, setFile] = useState<File | null>(null);
  const [items, setItems] = useState<{ id: string; origIndex: number; rotation: number }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const onFile = async ([f]: File[]) => {
    setFile(f);
    setError(null);
    setStatus(null);
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer());
      setItems(Array.from({ length: doc.getPageCount() }, (_, i) => ({ id: `${i}-${Date.now()}`, origIndex: i, rotation: 0 })));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load PDF.');
    }
  };

  const move = (idx: number, dir: -1 | 1) => {
    setItems((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const exportPdf = async () => {
    if (!file || items.length === 0) return;
    setError(null);
    try {
      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, items.map((i) => i.origIndex));
      copied.forEach((p, idx) => {
        if (items[idx].rotation) {
          p.setRotation(degrees((p.getRotation().angle + items[idx].rotation) % 360));
        }
        out.addPage(p);
      });
      const bytes = await out.save();
      triggerBlobDownload(pdfBytesToBlob(bytes), replaceFileExt(`${file.name.replace(/\.pdf$/i, '')}-organized`, 'pdf'));
      setStatus(`Exported reorganized PDF with ${items.length} pages.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.');
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="application/pdf,.pdf" maxSizeMB={50} files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setItems([]); }} />
      {items.length > 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {items.map((item, idx) => (
              <div key={item.id} className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-900 dark:text-white tabular-nums">Position {idx + 1}</span>
                  <span className="tabular-nums">Orig p.{item.origIndex + 1}</span>
                </div>
                {item.rotation > 0 && <p className="text-xs text-blue-500">Rotated +{item.rotation}°</p>}
                <div className="flex items-center justify-between gap-1">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="Move earlier" className="p-1.5 rounded border border-slate-200 dark:border-[#1B263B] hover:border-blue-500 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => move(idx, 1)} disabled={idx === items.length - 1} aria-label="Move later" className="p-1.5 rounded border border-slate-200 dark:border-[#1B263B] hover:border-blue-500 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))} aria-label="Rotate 90 degrees" className="p-1.5 rounded border border-slate-200 dark:border-[#1B263B] hover:border-blue-500 cursor-pointer"><RotateCw className="w-3.5 h-3.5" /></button>
                  </div>
                  <button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))} aria-label="Remove page" className="p-1.5 rounded text-slate-400 hover:text-red-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
          <button type="button" onClick={exportPdf} className={btnPrimary}>
            <Download className="w-4 h-4" /> Export Organized PDF
          </button>
        </>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {status && <StatusBanner variant="success">{status}</StatusBanner>}
    </div>
  );
}

// 8. PDF Metadata Viewer
function PdfMetadataTool() {
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<{ label: string; value: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFile = async ([f]: File[]) => {
    setFile(f);
    setError(null);
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      const firstPage = doc.getPageCount() > 0 ? doc.getPage(0).getSize() : null;
      setRows([
        { label: 'File Name', value: f.name },
        { label: 'File Size', value: formatBytes(f.size) },
        { label: 'Page Count', value: String(doc.getPageCount()) },
        { label: 'Page 1 Size (pt)', value: firstPage ? `${firstPage.width.toFixed(1)} × ${firstPage.height.toFixed(1)} pt` : 'N/A' },
        { label: 'Encrypted', value: doc.isEncrypted ? 'Yes' : 'No' },
        { label: 'Title', value: doc.getTitle() || '—' },
        { label: 'Author', value: doc.getAuthor() || '—' },
        { label: 'Subject', value: doc.getSubject() || '—' },
        { label: 'Creator', value: doc.getCreator() || '—' },
        { label: 'Producer', value: doc.getProducer() || '—' },
        { label: 'Keywords', value: doc.getKeywords() || '—' },
        { label: 'Creation Date', value: doc.getCreationDate()?.toLocaleString() || '—' },
        { label: 'Modification Date', value: doc.getModificationDate()?.toLocaleString() || '—' },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to parse PDF metadata.');
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="application/pdf,.pdf" maxSizeMB={50} files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setRows(null); }} />
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {rows && (
        <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
          {rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
              <dt className="text-slate-500 dark:text-slate-400 shrink-0">{r.label}</dt>
              <dd className="font-mono text-right text-slate-900 dark:text-slate-100 truncate">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

export default function PdfToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'pdf-merge':
      return <PdfMergeTool />;
    case 'pdf-split':
      return <PdfSplitExtractTool mode="split" />;
    case 'pdf-page-extractor':
      return <PdfSplitExtractTool mode="extract" />;
    case 'pdf-compress':
      return <PdfCompressTool />;
    case 'pdf-to-jpg':
      return <PdfToJpgTool />;
    case 'jpg-to-pdf':
      return <JpgToPdfTool />;
    case 'pdf-rotate':
      return <PdfRotateTool />;
    case 'pdf-page-organizer':
      return <PdfOrganizerTool />;
    case 'pdf-metadata-viewer':
      return <PdfMetadataTool />;
    case 'pdf-password-protection':
      return (
        <ComingSoonPanel
          title="PDF Password Protection"
          reason="Standards-compliant AES-256 PDF encryption is not implemented in pure JavaScript pdf-lib. We refuse to pretend a file is password-protected without real encryption."
          requirements={[
            'A compiled WebAssembly PDF engine such as qpdf-wasm running client-side, OR',
            'A secured server-side endpoint invoking qpdf with strict zero-retention cleanup.',
          ]}
          alternatives={[
            { label: 'PDF Metadata Viewer', to: '/tools/pdf-metadata-viewer' },
            { label: 'PDF Merge', to: '/tools/pdf-merge' },
            { label: 'PDF Page Organizer', to: '/tools/pdf-page-organizer' },
          ]}
        />
      );
    case 'pdf-unlock':
      return (
        <ComingSoonPanel
          title="PDF Unlock"
          reason="Unlocking encrypted PDFs that you are authorized to modify requires a full decryption engine capable of processing user/owner passwords securely."
          requirements={[
            'Authorized document ownership and the known document password.',
            'A real decryption worker such as qpdf-wasm or a configured backend endpoint.',
          ]}
          alternatives={[
            { label: 'PDF Metadata Viewer', to: '/tools/pdf-metadata-viewer' },
            { label: 'PDF Split', to: '/tools/pdf-split' },
          ]}
        />
      );
    default:
      return <PdfMergeTool />;
  }
}
