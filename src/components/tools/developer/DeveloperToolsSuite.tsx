import { Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatHtml, formatXml, minifyCss, minifyJsConservative } from '../../../utils/dataParsers';
import { formatBytes, triggerTextDownload } from '../../../utils/format';
import { CopyButton } from '../../ui/CopyButton';
import { StatusBanner } from '../../ui/StatusBanner';
import BulkImageConverter from './BulkImageConverter';
import CssGlassmorphismGenerator from './CssGlassmorphismGenerator';
import JsonValidatorFormatter from './JsonValidatorFormatter';
import MarkdownHtmlEditor from './MarkdownHtmlEditor';
import RegexTesterDebugger from './RegexTesterDebugger';

const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';
const textareaCls =
  'w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-3.5 font-mono text-xs sm:text-[13px] text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';
const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';

function countJsonStats(val: unknown): { keys: number; maxDepth: number } {
  let keys = 0;
  let maxDepth = 0;
  const walk = (node: unknown, depth: number) => {
    if (depth > maxDepth) maxDepth = depth;
    if (Array.isArray(node)) {
      node.forEach((n) => walk(n, depth + 1));
    } else if (node !== null && typeof node === 'object') {
      const entries = Object.entries(node as Record<string, unknown>);
      keys += entries.length;
      entries.forEach(([, v]) => walk(v, depth + 1));
    }
  };
  walk(val, 1);
  return { keys, maxDepth };
}

// 1. JSON Formatter / Validator / Minifier
function JsonTool({ slug }: { slug: string }) {
  const [input, setInput] = useState('{\n  "platform": "SmartTools PK",\n  "localProcessing": true,\n  "categories": 12\n}');
  const [output, setOutput] = useState('');
  const [indent, setIndent] = useState<'2' | '4' | 'tab'>('2');
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const run = (mode: 'format' | 'minify' | 'validate') => {
    try {
      const parsed = JSON.parse(input);
      const stats = countJsonStats(parsed);
      if (mode === 'format') {
        const res = JSON.stringify(parsed, null, indent === 'tab' ? '\t' : Number(indent));
        setOutput(res);
        setStatus({ ok: true, msg: `Valid JSON formatted (${stats.keys} keys, depth ${stats.maxDepth}).` });
      } else if (mode === 'minify') {
        const res = JSON.stringify(parsed);
        setOutput(res);
        const origB = new TextEncoder().encode(input).length;
        const newB = new TextEncoder().encode(res).length;
        const saved = origB > 0 ? (((origB - newB) / origB) * 100).toFixed(1) : '0';
        setStatus({ ok: true, msg: `Minified from ${formatBytes(origB)} to ${formatBytes(newB)} (${saved}% saved).` });
      } else {
        setOutput(JSON.stringify(parsed, null, 2));
        setStatus({ ok: true, msg: `Valid JSON · Root type: ${Array.isArray(parsed) ? 'Array' : typeof parsed} · Keys: ${stats.keys} · Depth: ${stats.maxDepth}` });
      }
    } catch (e) {
      setStatus({ ok: false, msg: e instanceof Error ? e.message : 'Invalid JSON syntax.' });
      setOutput('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {slug !== 'json-minifier' && (
          <select value={indent} onChange={(e) => setIndent(e.target.value as typeof indent)} className={`${inputCls} w-36`}>
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
            <option value="tab">Tab indent</option>
          </select>
        )}
        <button type="button" onClick={() => run(slug === 'json-minifier' ? 'minify' : slug === 'json-validator' ? 'validate' : 'format')} className={btnPrimary}>
          {slug === 'json-minifier' ? 'Minify JSON' : slug === 'json-validator' ? 'Validate JSON' : 'Format JSON'}
        </button>
        <button type="button" onClick={() => run('minify')} className={btnSecondary}>Minify</button>
        <button type="button" onClick={() => run('validate')} className={btnSecondary}>Validate</button>
        <button type="button" onClick={() => { setInput(''); setOutput(''); setStatus(null); }} className={btnSecondary}>Clear</button>
      </div>

      {status && <StatusBanner variant={status.ok ? 'success' : 'error'}>{status.msg}</StatusBanner>}

      <div className="grid gap-4 lg:grid-cols-2">
        <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          Input JSON
          <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={12} className={textareaCls} />
        </label>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
            <span>Output</span>
            <div className="flex gap-2">
              <CopyButton value={output} size="xs" />
              <button type="button" disabled={!output} onClick={() => triggerTextDownload(output, 'data.json', 'application/json')} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1B263B] px-2.5 py-1 text-xs disabled:opacity-40 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Save
              </button>
            </div>
          </div>
          <textarea readOnly value={output} rows={12} className={textareaCls} />
        </div>
      </div>
    </div>
  );
}

// 2. XML / HTML Formatter & CSS / JS Minifier
function CodeTransformTool({ slug }: { slug: string }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const run = () => {
    setError(null);
    setInfo(null);
    try {
      let res = '';
      if (slug === 'xml-formatter') res = formatXml(input);
      else if (slug === 'html-formatter') res = formatHtml(input);
      else if (slug === 'css-minifier') res = minifyCss(input);
      else res = minifyJsConservative(input);
      setOutput(res);
      const origB = new TextEncoder().encode(input).length;
      const newB = new TextEncoder().encode(res).length;
      setInfo(`${formatBytes(origB)} → ${formatBytes(newB)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to process code.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={run} className={btnPrimary}>
          {slug.includes('minifier') ? 'Minify Code' : 'Format Code'}
        </button>
        <button type="button" onClick={() => { setInput(''); setOutput(''); setError(null); setInfo(null); }} className={btnSecondary}>Clear</button>
      </div>
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {info && <StatusBanner variant="success">Done · {info}</StatusBanner>}
      <div className="grid gap-4 lg:grid-cols-2">
        <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste source code here..." rows={12} className={textareaCls} />
        <div className="space-y-2">
          <textarea readOnly value={output} rows={12} className={textareaCls} />
          <div className="flex justify-end"><CopyButton value={output} label="Copy Output" size="xs" /></div>
        </div>
      </div>
    </div>
  );
}

// 3. URL & HTML Encoders/Decoders
function EncoderDecoderTool({ slug }: { slug: string }) {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'component' | 'uri'>('component');
  const [error, setError] = useState<string | null>(null);

  const output = useMemo(() => {
    setError(null);
    if (!input) return '';
    try {
      if (slug === 'url-encoder') return mode === 'component' ? encodeURIComponent(input) : encodeURI(input);
      if (slug === 'url-decoder') return mode === 'component' ? decodeURIComponent(input) : decodeURI(input);
      if (slug === 'html-encoder') {
        return input
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }
      if (slug === 'html-decoder') {
        const doc = new DOMParser().parseFromString(input, 'text/html');
        return doc.documentElement.textContent || '';
      }
      return input;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Malformed input.');
      return '';
    }
  }, [input, slug, mode]);

  return (
    <div className="space-y-5">
      {(slug === 'url-encoder' || slug === 'url-decoder') && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode('component')} className={mode === 'component' ? btnPrimary : btnSecondary}>
            Component (Query Values)
          </button>
          <button type="button" onClick={() => setMode('uri')} className={mode === 'uri' ? btnPrimary : btnSecondary}>
            Full URI
          </button>
        </div>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      <div className="grid gap-4 lg:grid-cols-2">
        <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter input string..." rows={7} className={textareaCls} />
        <div className="space-y-2">
          <textarea readOnly value={output} rows={7} className={textareaCls} />
          <div className="flex justify-end"><CopyButton value={output} size="xs" /></div>
        </div>
      </div>
    </div>
  );
}

// 4. Web Crypto Hash Generator
function HashGeneratorTool() {
  const [input, setInput] = useState('');
  const [format, setFormat] = useState<'hex' | 'base64'>('hex');
  const [hashes, setHashes] = useState<{ algo: string; digest: string }[]>([]);

  useEffect(() => {
    let active = true;
    const compute = async () => {
      const enc = new TextEncoder().encode(input);
      const algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
      const results: { algo: string; digest: string }[] = [];
      for (const algo of algos) {
        const buf = await crypto.subtle.digest(algo, enc);
        const bytes = new Uint8Array(buf);
        const digest =
          format === 'hex'
            ? Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
            : btoa(String.fromCharCode(...bytes));
        results.push({ algo, digest });
      }
      if (active) setHashes(results);
    };
    void compute();
    return () => { active = false; };
  }, [input, format]);

  return (
    <div className="space-y-5">
      <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type or paste text to hash with Web Crypto API..." rows={5} className={textareaCls} />
      <div className="flex gap-2">
        <button type="button" onClick={() => setFormat('hex')} className={format === 'hex' ? btnPrimary : btnSecondary}>Hex</button>
        <button type="button" onClick={() => setFormat('base64')} className={format === 'base64' ? btnPrimary : btnSecondary}>Base64</button>
      </div>
      <div className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
        {hashes.map((h) => (
          <div key={h.algo} className="p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">{h.algo}</span>
              <CopyButton value={h.digest} size="xs" />
            </div>
            <p className="font-mono text-xs text-slate-600 dark:text-slate-300 break-all">{h.digest}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// 5. Regex Tester
function RegexTesterTool() {
  const [pattern, setPattern] = useState('\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b');
  const [flags, setFlags] = useState('gi');
  const [sample, setSample] = useState('Contact support@smarttoolspk.example or sales@example.org for details.');

  const { matches, error } = useMemo(() => {
    if (!pattern) return { matches: [], error: null };
    try {
      const safeFlags = flags.includes('g') ? flags : `${flags}g`;
      const re = new RegExp(pattern, safeFlags);
      const list = Array.from(sample.matchAll(re)).slice(0, 100).map((m) => ({
        text: m[0],
        index: m.index ?? 0,
        groups: m.slice(1),
      }));
      return { matches: list, error: null };
    } catch (e) {
      return { matches: [], error: e instanceof Error ? e.message : 'Invalid regex.' };
    }
  }, [pattern, flags, sample]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="sm:col-span-3 space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Regular Expression Pattern
          <input type="text" value={pattern} onChange={(e) => setPattern(e.target.value)} className={`${inputCls} font-mono`} />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Flags (g, i, m, s, u)
          <input type="text" value={flags} onChange={(e) => setFlags(e.target.value.replace(/[^gimsuy]/g, ''))} className={`${inputCls} font-mono`} />
        </label>
      </div>
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      <textarea value={sample} onChange={(e) => setSample(e.target.value)} rows={6} className={textareaCls} placeholder="Test string..." />
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D] p-4 space-y-2">
        <p className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">{matches.length} Match(es) Found</p>
        {matches.length === 0 ? (
          <p className="text-xs text-slate-500">No matches in the current test string.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#1B263B]">
            {matches.map((m, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs font-mono">
                <span className="text-blue-600 dark:text-blue-400 break-all">"{m.text}"</span>
                <span className="text-slate-500 tabular-nums">index {m.index}{m.groups.length ? ` · groups: [${m.groups.join(', ')}]` : ''}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// 6. Timestamp Converter
function TimestampTool() {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [epochInput, setEpochInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 16));

  useEffect(() => {
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const parsedEpoch = useMemo(() => {
    const num = Number(epochInput.trim());
    if (!Number.isFinite(num)) return null;
    const ms = Math.abs(num) > 1e12 ? num : num * 1000;
    const d = new Date(ms);
    if (isNaN(d.getTime())) return null;
    return { iso: d.toISOString(), utc: d.toUTCString(), local: d.toLocaleString(), unit: Math.abs(num) > 1e12 ? 'milliseconds' : 'seconds' };
  }, [epochInput]);

  const parsedDate = useMemo(() => {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return null;
    return { sec: Math.floor(d.getTime() / 1000), ms: d.getTime() };
  }, [dateInput]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] px-4 py-3">
        <span className="text-xs text-slate-500 dark:text-slate-400">Current Unix Timestamp (seconds)</span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">{nowSec}</span>
          <CopyButton value={String(nowSec)} size="xs" />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Epoch Timestamp → Date (auto-detects s / ms)
            <input type="text" value={epochInput} onChange={(e) => setEpochInput(e.target.value)} className={`${inputCls} font-mono`} />
          </label>
          {parsedEpoch && (
            <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-lg border border-slate-200 dark:border-[#1B263B] text-xs">
              <div className="flex justify-between gap-2 px-3 py-2"><dt className="text-slate-500">Detected</dt><dd className="font-mono">{parsedEpoch.unit}</dd></div>
              <div className="flex justify-between gap-2 px-3 py-2"><dt className="text-slate-500">ISO-8601</dt><dd className="font-mono">{parsedEpoch.iso}</dd></div>
              <div className="flex justify-between gap-2 px-3 py-2"><dt className="text-slate-500">UTC</dt><dd className="font-mono text-right">{parsedEpoch.utc}</dd></div>
              <div className="flex justify-between gap-2 px-3 py-2"><dt className="text-slate-500">Local</dt><dd className="font-mono text-right">{parsedEpoch.local}</dd></div>
            </dl>
          )}
        </div>

        <div className="space-y-3">
          <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Local Date / Time → Epoch
            <input type="datetime-local" value={dateInput} onChange={(e) => setDateInput(e.target.value)} className={inputCls} />
          </label>
          {parsedDate && (
            <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-lg border border-slate-200 dark:border-[#1B263B] text-xs">
              <div className="flex items-center justify-between gap-2 px-3 py-2"><dt className="text-slate-500">Seconds</dt><dd className="flex items-center gap-2 font-mono">{parsedDate.sec} <CopyButton value={String(parsedDate.sec)} size="xs" label="Copy" /></dd></div>
              <div className="flex items-center justify-between gap-2 px-3 py-2"><dt className="text-slate-500">Milliseconds</dt><dd className="flex items-center gap-2 font-mono">{parsedDate.ms} <CopyButton value={String(parsedDate.ms)} size="xs" label="Copy" /></dd></div>
            </dl>
          )}
        </div>
      </div>
    </div>
  );
}

// 7. JWT Decoder (explicitly NO signature verification)
function decodeBase64Url(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function JwtDecoderTool() {
  const [token, setToken] = useState(
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IlNhbXBsZSBVc2VyIiwiaWF0IjoxNzAwMDAwMDAwfQ.signature_not_verified'
  );

  const decoded = useMemo(() => {
    const parts = token.trim().split('.');
    if (parts.length < 2) return { error: 'JWT must have at least header and payload segments separated by dots.' };
    try {
      const header = JSON.parse(decodeBase64Url(parts[0]));
      const payload = JSON.parse(decodeBase64Url(parts[1]));
      return { header, payload, hasSig: Boolean(parts[2]), error: null };
    } catch {
      return { error: 'Could not decode Base64URL JSON segments. Check that this is a valid JWT string.' };
    }
  }, [token]);

  return (
    <div className="space-y-5">
      <textarea value={token} onChange={(e) => setToken(e.target.value)} rows={4} placeholder="Paste JWT token here..." className={textareaCls} />
      {decoded.error ? (
        <StatusBanner variant="error">{decoded.error}</StatusBanner>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">Header</span>
              <CopyButton value={JSON.stringify(decoded.header, null, 2)} size="xs" />
            </div>
            <pre className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200">
              {JSON.stringify(decoded.header, null, 2)}
            </pre>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">Payload (Unverified Claims)</span>
              <CopyButton value={JSON.stringify(decoded.payload, null, 2)} size="xs" />
            </div>
            <pre className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200">
              {JSON.stringify(decoded.payload, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DeveloperToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'json-formatter':
    case 'json-validator':
    case 'json-minifier':
      return <JsonTool slug={slug} />;
    case 'xml-formatter':
    case 'html-formatter':
    case 'css-minifier':
    case 'javascript-minifier':
      return <CodeTransformTool slug={slug} />;
    case 'url-encoder':
    case 'url-decoder':
    case 'html-encoder':
    case 'html-decoder':
      return <EncoderDecoderTool slug={slug} />;
    case 'hash-generator':
      return <HashGeneratorTool />;
    case 'regex-tester':
      return <RegexTesterTool />;
    case 'timestamp-converter':
      return <TimestampTool />;
    case 'jwt-decoder':
      return <JwtDecoderTool />;
    case 'json-validator-formatter':
      return <JsonValidatorFormatter />;
    case 'regex-tester-debugger':
      return <RegexTesterDebugger />;
    case 'css-glassmorphism-generator':
      return <CssGlassmorphismGenerator />;
    case 'bulk-image-converter':
      return <BulkImageConverter />;
    case 'markdown-html-editor':
      return <MarkdownHtmlEditor />;
    default:
      return <JsonTool slug="json-formatter" />;
  }
}
