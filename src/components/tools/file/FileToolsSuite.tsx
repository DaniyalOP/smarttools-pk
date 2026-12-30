import JSZip from 'jszip';
import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { convertJsonToCsv, convertXmlToJson, parseCsvToJson } from '../../../utils/dataParsers';
import { formatBytes, triggerBlobDownload, triggerTextDownload } from '../../../utils/format';
import { CopyButton } from '../../ui/CopyButton';
import { FileDropzone } from '../../ui/FileDropzone';
import { StatusBanner } from '../../ui/StatusBanner';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';
const textareaCls =
  'w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-3.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';

const SIGNATURES: { label: string; mime: string; match: (b: Uint8Array) => boolean }[] = [
  { label: 'PNG Image', mime: 'image/png', match: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { label: 'JPEG Image', mime: 'image/jpeg', match: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { label: 'GIF Image', mime: 'image/gif', match: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  { label: 'WEBP Image', mime: 'image/webp', match: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 },
  { label: 'PDF Document', mime: 'application/pdf', match: (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 },
  { label: 'ZIP / Office Open XML Archive', mime: 'application/zip', match: (b) => b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07) },
  { label: 'GZIP Archive', mime: 'application/gzip', match: (b) => b[0] === 0x1f && b[1] === 0x8b },
  { label: 'WAV Audio', mime: 'audio/wav', match: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x41 && b[10] === 0x56 && b[11] === 0x45 },
  { label: 'MP3 Audio (ID3)', mime: 'audio/mpeg', match: (b) => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  { label: 'MP4 / QuickTime Video', mime: 'video/mp4', match: (b) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 },
  { label: 'WebM / MKV Video', mime: 'video/webm', match: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 },
];

const MIME_DICT = [
  ['.jpg / .jpeg', 'image/jpeg'], ['.png', 'image/png'], ['.webp', 'image/webp'], ['.gif', 'image/gif'],
  ['.svg', 'image/svg+xml'], ['.pdf', 'application/pdf'], ['.zip', 'application/zip'], ['.json', 'application/json'],
  ['.csv', 'text/csv'], ['.xml', 'application/xml'], ['.html', 'text/html'], ['.css', 'text/css'],
  ['.js', 'text/javascript'], ['.txt', 'text/plain'], ['.mp3', 'audio/mpeg'], ['.wav', 'audio/wav'],
  ['.mp4', 'video/mp4'], ['.webm', 'video/webm'], ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
];

// 1. File Size Checker
function FileSizeTool() {
  const [files, setFiles] = useState<File[]>([]);
  const total = files.reduce((s, f) => s + f.size, 0);

  return (
    <div className="space-y-6">
      <FileDropzone multiple maxSizeMB={500} files={files} onFiles={(inc) => setFiles((p) => [...p, ...inc])} onRemoveFile={(i) => setFiles((p) => p.filter((_, idx) => idx !== i))} onClear={() => setFiles([])} />
      {files.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1B263B]">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#0A101D] text-xs text-slate-500">
              <tr><th className="px-4 py-2.5 text-left">File</th><th className="px-4 py-2.5 text-right">Bytes</th><th className="px-4 py-2.5 text-right">Binary (KiB/MiB)</th><th className="px-4 py-2.5 text-right">Share</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1B263B]">
              {files.map((f, i) => (
                <tr key={`${f.name}-${i}`}>
                  <td className="px-4 py-2.5 truncate max-w-xs">{f.name}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{f.size.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{formatBytes(f.size)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-xs text-slate-500">{total ? `${((f.size / total) * 100).toFixed(1)}%` : '0%'}</td>
                </tr>
              ))}
              <tr className="bg-slate-50/60 dark:bg-[#0A101D] font-semibold">
                <td className="px-4 py-2.5">Total ({files.length} files)</td>
                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{total.toLocaleString()}</td>
                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{formatBytes(total)}</td>
                <td className="px-4 py-2.5 text-right text-xs tabular-nums">100%</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 2. File Type / MIME / Metadata Inspector
function FileInspectorTool({ slug }: { slug: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [details, setDetails] = useState<{ rows: { label: string; value: string }[]; hexPreview: string; mismatch: boolean } | null>(null);
  const [lookup, setLookup] = useState('');

  const onFile = async ([f]: File[]) => {
    setFile(f);
    const slice = await f.slice(0, 32).arrayBuffer();
    const bytes = new Uint8Array(slice);
    const sig = SIGNATURES.find((s) => s.match(bytes));
    const hexPreview = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
    const ext = f.name.includes('.') ? f.name.slice(f.name.lastIndexOf('.')).toLowerCase() : 'None';
    const mismatch = Boolean(sig && f.type && sig.mime !== f.type && !(sig.mime === 'application/zip' && /\.(docx|xlsx|pptx|jar)$/.test(ext)));
    setDetails({
      mismatch,
      hexPreview,
      rows: [
        { label: 'File Name', value: f.name },
        { label: 'Extension', value: ext },
        { label: 'File Size', value: `${formatBytes(f.size)} (${f.size.toLocaleString()} bytes)` },
        { label: 'Browser Reported MIME', value: f.type || 'Not reported' },
        { label: 'Magic-Byte Detection', value: sig ? `${sig.label} (${sig.mime})` : 'No binary signature match (possibly plain text / unknown)' },
        { label: 'Last Modified', value: new Date(f.lastModified).toLocaleString() },
      ],
    });
  };

  const filteredDict = MIME_DICT.filter(([ext, mime]) => ext.includes(lookup.toLowerCase()) || mime.includes(lookup.toLowerCase()));

  return (
    <div className="space-y-6">
      <FileDropzone maxSizeMB={100} files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setDetails(null); }} />
      {details && (
        <div className="space-y-4">
          {details.mismatch && (
            <StatusBanner variant="warning" title="Signature Mismatch Detected">
              The file’s leading magic bytes do not match the browser-reported MIME type or extension. Treat unexpected mismatches with caution.
            </StatusBanner>
          )}
          <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
            {details.rows.map((r) => (
              <div key={r.label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                <dt className="text-slate-500 shrink-0">{r.label}</dt>
                <dd className="font-mono text-right text-slate-900 dark:text-slate-100 break-all">{r.value}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4">
            <p className="text-xs font-medium text-slate-500 mb-1.5">First 32 Bytes (Hex)</p>
            <p className="font-mono text-xs text-slate-800 dark:text-slate-200 break-all">{details.hexPreview || 'Empty file'}</p>
          </div>
        </div>
      )}

      {slug === 'mime-type-checker' && (
        <div className="pt-4 border-t border-slate-200 dark:border-[#1B263B] space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Common MIME Type Reference</h3>
          <input type="search" value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="Search extension or MIME (e.g. .pdf, image/)..." className={inputCls} />
          <div className="grid gap-2 sm:grid-cols-2">
            {filteredDict.map(([ext, mime]) => (
              <div key={ext} className="flex justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] px-3 py-2 text-xs font-mono">
                <span className="font-semibold text-slate-900 dark:text-white">{ext}</span>
                <span className="text-slate-500 truncate">{mime}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// 3. File Hash Generator
function FileHashTool() {
  const [file, setFile] = useState<File | null>(null);
  const [hashes, setHashes] = useState<{ algo: string; digest: string }[]>([]);
  const [compare, setCompare] = useState('');
  const [busy, setBusy] = useState(false);

  const onFile = async ([f]: File[]) => {
    setFile(f);
    setBusy(true);
    setHashes([]);
    const buf = await f.arrayBuffer();
    const out: { algo: string; digest: string }[] = [];
    for (const algo of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) {
      const digestBuf = await crypto.subtle.digest(algo, buf);
      const hex = Array.from(new Uint8Array(digestBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      out.push({ algo, digest: hex });
    }
    setHashes(out);
    setBusy(false);
  };

  const normalizedCompare = compare.trim().toLowerCase();
  const matched = normalizedCompare ? hashes.find((h) => h.digest === normalizedCompare) : undefined;

  return (
    <div className="space-y-6">
      <FileDropzone maxSizeMB={100} files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setHashes([]); }} />
      {busy && <StatusBanner variant="info">Computing cryptographic hashes locally...</StatusBanner>}
      {hashes.length > 0 && (
        <>
          <div className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
            {hashes.map((h) => (
              <div key={h.algo} className="p-4 space-y-1.5">
                <div className="flex justify-between items-center"><span className="text-xs font-semibold text-slate-900 dark:text-white">{h.algo}</span><CopyButton value={h.digest} size="xs" /></div>
                <p className="font-mono text-xs text-slate-600 dark:text-slate-300 break-all">{h.digest}</p>
              </div>
            ))}
          </div>
          <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Verify Against Expected Checksum (optional)
            <input type="text" value={compare} onChange={(e) => setCompare(e.target.value)} placeholder="Paste SHA-256 / SHA-512 hash..." className={`${inputCls} font-mono`} />
          </label>
          {normalizedCompare && (
            <StatusBanner variant={matched ? 'success' : 'error'}>
              {matched ? `Checksum matches ${matched.algo} exactly.` : 'No computed hash matches the expected value.'}
            </StatusBanner>
          )}
        </>
      )}
    </div>
  );
}

// 4. ZIP Creator & Extractor
function ZipCreatorTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [zipName, setZipName] = useState('archive.zip');
  const [busy, setBusy] = useState(false);

  const createZip = async () => {
    if (files.length === 0) return;
    setBusy(true);
    const zip = new JSZip();
    files.forEach((f) => zip.file(f.name, f));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    triggerBlobDownload(blob, zipName.endsWith('.zip') ? zipName : `${zipName}.zip`);
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <FileDropzone multiple maxSizeMB={100} label="Drop files to bundle into a ZIP archive" files={files} onFiles={(inc) => setFiles((p) => [...p, ...inc])} onRemoveFile={(i) => setFiles((p) => p.filter((_, idx) => idx !== i))} onClear={() => setFiles([])} />
      {files.length > 0 && (
        <div className="flex flex-wrap items-end gap-4">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Archive Name
            <input type="text" value={zipName} onChange={(e) => setZipName(e.target.value)} className={inputCls} />
          </label>
          <button type="button" onClick={createZip} disabled={busy} className={btnPrimary}>
            <Download className="w-4 h-4" /> {busy ? 'Compressing...' : 'Create & Download ZIP'}
          </button>
        </div>
      )}
    </div>
  );
}

function ZipExtractorTool() {
  const [file, setFile] = useState<File | null>(null);
  const [entries, setEntries] = useState<{ name: string; dir: boolean; obj: JSZip.JSZipObject }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const onFile = async ([f]: File[]) => {
    setFile(f);
    setError(null);
    setEntries([]);
    try {
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      const list: { name: string; dir: boolean; obj: JSZip.JSZipObject }[] = [];
      zip.forEach((relativePath, zipEntry) => {
        list.push({ name: relativePath, dir: zipEntry.dir, obj: zipEntry });
      });
      setEntries(list);
    } catch {
      setError('Could not open this ZIP archive. Ensure it is a valid, unencrypted .zip file.');
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept=".zip,application/zip" maxSizeMB={100} files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setEntries([]); }} />
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {entries.length > 0 && (
        <div className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B]">
          {entries.map((entry) => (
            <div key={entry.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className={`truncate font-mono text-xs ${entry.dir ? 'text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                {entry.name}
              </span>
              {!entry.dir && (
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await entry.obj.async('blob');
                    const baseName = entry.name.split('/').pop() || 'file';
                    triggerBlobDownload(blob, baseName);
                  }}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                >
                  Extract
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 5. CSV <-> JSON & XML -> JSON
function DataConvertTool({ mode }: { mode: 'csv-to-json' | 'json-to-csv' | 'xml-to-json' }) {
  const defaultInput =
    mode === 'csv-to-json'
      ? 'name,city,role\nAmina,Lahore,Designer\nHassan,Karachi,Engineer'
      : mode === 'json-to-csv'
      ? '[\n  {"name": "Amina", "city": "Lahore", "role": "Designer"},\n  {"name": "Hassan", "city": "Karachi", "role": "Engineer"}\n]'
      : '<tools>\n  <tool id="1">\n    <name>SmartTools PK</name>\n    <local>true</local>\n  </tool>\n</tools>';

  const [input, setInput] = useState(defaultInput);
  const [delimiter, setDelimiter] = useState(',');
  const [hasHeader, setHasHeader] = useState(true);

  const output = useMemo(() => {
    try {
      if (mode === 'csv-to-json') return { text: JSON.stringify(parseCsvToJson(input, { delimiter, hasHeader }), null, 2), error: null };
      if (mode === 'json-to-csv') return { text: convertJsonToCsv(input, delimiter).csv, error: null };
      return { text: JSON.stringify(convertXmlToJson(input), null, 2), error: null };
    } catch (e) {
      return { text: '', error: e instanceof Error ? e.message : 'Conversion failed.' };
    }
  }, [input, delimiter, hasHeader, mode]);

  const outExt = mode === 'json-to-csv' ? 'csv' : 'json';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        {(mode === 'csv-to-json' || mode === 'json-to-csv') && (
          <select value={delimiter} onChange={(e) => setDelimiter(e.target.value)} className={`${inputCls} w-40`}>
            <option value=",">Comma (,)</option>
            <option value=";">Semicolon (;)</option>
            <option value="\t">Tab (\t)</option>
          </select>
        )}
        {mode === 'csv-to-json' && (
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="accent-blue-600 w-4 h-4" />
            First row is header
          </label>
        )}
        <CopyButton value={output.text} size="xs" />
        <button type="button" disabled={!output.text} onClick={() => triggerTextDownload(output.text, `converted.${outExt}`)} className={btnPrimary}>
          <Download className="w-4 h-4" /> Download .{outExt.toUpperCase()}
        </button>
      </div>

      {output.error && <StatusBanner variant="error">{output.error}</StatusBanner>}

      <div className="grid gap-4 lg:grid-cols-2">
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={12} className={textareaCls} />
        <textarea readOnly value={output.text} rows={12} className={textareaCls} />
      </div>
    </div>
  );
}

export default function FileToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'file-size-checker':
      return <FileSizeTool />;
    case 'file-type-detector':
    case 'mime-type-checker':
    case 'file-metadata-viewer':
      return <FileInspectorTool slug={slug} />;
    case 'file-hash-generator':
      return <FileHashTool />;
    case 'zip-creator':
      return <ZipCreatorTool />;
    case 'zip-extractor':
      return <ZipExtractorTool />;
    case 'csv-to-json':
      return <DataConvertTool mode="csv-to-json" />;
    case 'json-to-csv':
      return <DataConvertTool mode="json-to-csv" />;
    case 'xml-to-json':
      return <DataConvertTool mode="xml-to-json" />;
    default:
      return <FileSizeTool />;
  }
}
