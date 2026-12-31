import JsBarcode from 'jsbarcode';
import { Download, RefreshCw } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useRef, useState } from 'react';
import { triggerBlobDownload, triggerDataUrlDownload, triggerTextDownload } from '../../../utils/format';
import { CopyButton } from '../../ui/CopyButton';
import { StatusBanner } from '../../ui/StatusBanner';
import { UrduPoetryPostMakerTool } from './UrduPoetryPostMaker';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';

function secureRandInt(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

// 1. Password Generator
function PasswordGeneratorTool() {
  const [length, setLength] = useState(16);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [nums, setNums] = useState(true);
  const [syms, setSyms] = useState(true);
  const [noAmb, setNoAmb] = useState(false);
  const [password, setPassword] = useState('');

  const generate = () => {
    let chars = '';
    if (upper) chars += noAmb ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (lower) chars += noAmb ? 'abcdefghijkmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
    if (nums) chars += noAmb ? '23456789' : '0123456789';
    if (syms) chars += '!@#$%^&*()-_=+[]{}';
    if (!chars) { setPassword(''); return; }
    let out = '';
    for (let i = 0; i < length; i++) out += chars[secureRandInt(chars.length)];
    setPassword(out);
  };

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [length, upper, lower, nums, syms, noAmb]);

  const poolSize = (upper ? (noAmb ? 24 : 26) : 0) + (lower ? (noAmb ? 25 : 26) : 0) + (nums ? (noAmb ? 8 : 10) : 0) + (syms ? 18 : 0);
  const entropy = poolSize > 0 ? Math.round(length * Math.log2(poolSize)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4">
        <span className="flex-1 font-mono text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-all">{password || 'Select at least one character set'}</span>
        <CopyButton value={password} label="Copy" />
        <button type="button" onClick={generate} className={btnPrimary}><RefreshCw className="w-4 h-4" /> Regenerate</button>
      </div>

      <div className="space-y-3">
        <label className="block max-w-md space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Length: <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">{length}</span> · Estimated entropy: <span className="font-mono tabular-nums">{entropy} bits</span>
          <input type="range" min={6} max={64} value={length} onChange={(e) => setLength(Number(e.target.value))} className="w-full accent-blue-600" />
        </label>

        <div className="flex flex-wrap gap-5 text-sm text-slate-700 dark:text-slate-200">
          {[
            ['Uppercase (A–Z)', upper, setUpper],
            ['Lowercase (a–z)', lower, setLower],
            ['Numbers (0–9)', nums, setNums],
            ['Symbols (!@#$...)', syms, setSyms],
            ['Avoid ambiguous (0,O,l,1)', noAmb, setNoAmb],
          ].map(([label, val, setter]) => (
            <label key={label as string} className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={val as boolean} onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)} className="accent-blue-600 w-4 h-4" />
              {label as string}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

// 2. Strong Password Checker
function PasswordCheckerTool() {
  const [pw, setPw] = useState('');

  const analysis = useMemo(() => {
    if (!pw) return null;
    const hasLower = /[a-z]/.test(pw);
    const hasUpper = /[A-Z]/.test(pw);
    const hasNum = /\d/.test(pw);
    const hasSym = /[^a-zA-Z0-9]/.test(pw);
    let pool = 0;
    if (hasLower) pool += 26;
    if (hasUpper) pool += 26;
    if (hasNum) pool += 10;
    if (hasSym) pool += 32;
    const entropy = pool ? Math.round(pw.length * Math.log2(pool)) : 0;
    const common = /^(123456|password|qwerty|abc123|admin|pakistan|111111)/i.test(pw);
    const tips: string[] = [];
    if (pw.length < 12) tips.push('Use at least 12–16 characters.');
    if (!hasUpper) tips.push('Add uppercase letters.');
    if (!hasLower) tips.push('Add lowercase letters.');
    if (!hasNum) tips.push('Include digits.');
    if (!hasSym) tips.push('Include symbols (e.g. !, #, %).');
    if (common) tips.push('Avoid predictable words or sequences.');
    if (/(.)\1{2,}/.test(pw)) tips.push('Avoid repeating the same character 3+ times.');
    const label = common || entropy < 40 ? 'Weak' : entropy < 60 ? 'Fair' : entropy < 80 ? 'Strong' : 'Very Strong';
    const color = label === 'Weak' ? 'text-red-500' : label === 'Fair' ? 'text-amber-500' : 'text-emerald-500';
    return { entropy, label, color, tips, hasLower, hasUpper, hasNum, hasSym };
  }, [pw]);

  return (
    <div className="space-y-5">
      <input type="text" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Type a password to analyze locally (never sent anywhere)..." className={`${inputCls} font-mono`} />
      {analysis && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Strength</p><p className={`mt-1 text-xl font-bold ${analysis.color}`}>{analysis.label}</p></div>
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Estimated Entropy</p><p className="mt-1 text-xl font-bold text-slate-900 dark:text-white tabular-nums">{analysis.entropy} bits</p></div>
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Length</p><p className="mt-1 text-xl font-bold text-slate-900 dark:text-white tabular-nums">{pw.length} chars</p></div>
          </div>
          {analysis.tips.length > 0 ? (
            <StatusBanner variant="info" title="Ways to strengthen">
              <ul className="list-disc pl-5 mt-1 space-y-0.5">{analysis.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            </StatusBanner>
          ) : (
            <StatusBanner variant="success">Good length, variety, and entropy with no obvious weak patterns detected.</StatusBanner>
          )}
        </div>
      )}
    </div>
  );
}

// 3. UUID Generator
function UuidGeneratorTool() {
  const [count, setCount] = useState(5);
  const [upper, setUpper] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [list, setList] = useState<string[]>([]);

  const gen = () => {
    const n = Math.min(100, Math.max(1, count));
    const items = Array.from({ length: n }, () => {
      let id: string = crypto.randomUUID();
      if (!hyphens) id = id.replace(/-/g, '');
      if (upper) id = id.toUpperCase();
      return id;
    });
    setList(items);
  };

  useEffect(() => {
    gen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, upper, hyphens]);

  const text = list.join('\n');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          Count
          <input type="number" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} className={`${inputCls} w-24`} />
        </label>
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={upper} onChange={(e) => setUpper(e.target.checked)} className="accent-blue-600 w-4 h-4" /> Uppercase</label>
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={hyphens} onChange={(e) => setHyphens(e.target.checked)} className="accent-blue-600 w-4 h-4" /> Hyphens</label>
        <button type="button" onClick={gen} className={btnPrimary}><RefreshCw className="w-4 h-4" /> Generate</button>
        <CopyButton value={text} label="Copy All" />
      </div>
      <textarea readOnly value={text} rows={Math.min(12, Math.max(4, count))} className="w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4 font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100" />
    </div>
  );
}

// 4. QR Code Generator
function QrCodeGeneratorTool() {
  const [text, setText] = useState('https://smarttools-pk-n1a7.vercel.app');
  const [size, setSize] = useState(320);
  const [fg, setFg] = useState('#0F172A');
  const [bg, setBg] = useState('#FFFFFF');
  const [level, setLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [pngUrl, setPngUrl] = useState('');
  const [svgStr, setSvgStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!text.trim()) { setPngUrl(''); setSvgStr(''); return; }
    setError(null);
    QRCode.toDataURL(text, { width: size, margin: 2, color: { dark: fg, light: bg }, errorCorrectionLevel: level })
      .then(setPngUrl)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to generate QR code.'));
    QRCode.toString(text, { type: 'svg', width: size, margin: 2, color: { dark: fg, light: bg }, errorCorrectionLevel: level })
      .then(setSvgStr)
      .catch(() => {});
  }, [text, size, fg, bg, level]);

  return (
    <div className="grid gap-8 md:grid-cols-2 items-start">
      <div className="space-y-4">
        <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          URL or Text Content
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className="w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] p-3 text-sm focus:border-blue-500 focus:outline-none" />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Size (px)
            <select value={size} onChange={(e) => setSize(Number(e.target.value))} className={inputCls}>
              <option value={240}>240 × 240</option>
              <option value={320}>320 × 320</option>
              <option value={512}>512 × 512</option>
              <option value={1024}>1024 × 1024</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Error Correction
            <select value={level} onChange={(e) => setLevel(e.target.value as typeof level)} className={inputCls}>
              <option value="L">Low (7%)</option>
              <option value="M">Medium (15%)</option>
              <option value="Q">Quartile (25%)</option>
              <option value="H">High (30%)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Foreground Color
            <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] cursor-pointer" />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Background Color
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] cursor-pointer" />
          </label>
        </div>
        {error && <StatusBanner variant="error">{error}</StatusBanner>}
      </div>

      <div className="flex flex-col items-center space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white p-4">
          {pngUrl ? <img src={pngUrl} alt="Generated QR code" loading="lazy" decoding="async" className="w-60 h-60 object-contain" /> : <div className="w-60 h-60 flex items-center justify-center text-xs text-slate-400">Enter text to preview</div>}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!pngUrl} onClick={() => triggerDataUrlDownload(pngUrl, 'qrcode.png')} className={btnPrimary}><Download className="w-4 h-4" /> Download PNG</button>
          <button type="button" disabled={!svgStr} onClick={() => triggerTextDownload(svgStr, 'qrcode.svg', 'image/svg+xml')} className={btnSecondary}><Download className="w-4 h-4" /> Download SVG</button>
        </div>
      </div>
    </div>
  );
}

// 5. Barcode Generator
function BarcodeGeneratorTool() {
  const [value, setValue] = useState('SMARTTOOLS-2026');
  const [format, setFormat] = useState('CODE128');
  const [lineColor, setLineColor] = useState('#0F172A');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [displayValue, setDisplayValue] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || !value.trim()) return;
    setError(null);
    try {
      JsBarcode(svgRef.current, value.trim(), {
        format,
        lineColor,
        background: bgColor,
        displayValue,
        margin: 12,
        height: 80,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : `Invalid input for ${format} barcode.`);
    }
  }, [value, format, lineColor, bgColor, displayValue]);

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    triggerBlobDownload(new Blob([xml], { type: 'image/svg+xml' }), 'barcode.svg');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
        <label className="sm:col-span-2 space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Barcode Value
          <input type="text" value={value} onChange={(e) => setValue(e.target.value)} className={`${inputCls} font-mono`} />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Format
          <select value={format} onChange={(e) => setFormat(e.target.value)} className={inputCls}>
            <option value="CODE128">CODE128</option>
            <option value="EAN13">EAN-13 (12-13 digits)</option>
            <option value="UPC">UPC (11-12 digits)</option>
            <option value="CODE39">CODE39</option>
            <option value="ITF14">ITF-14 (14 digits)</option>
          </select>
        </label>
        <label className="inline-flex items-center gap-2 text-sm pb-2.5 cursor-pointer">
          <input type="checkbox" checked={displayValue} onChange={(e) => setDisplayValue(e.target.checked)} className="accent-blue-600 w-4 h-4" />
          Show text
        </label>
      </div>

      <div className="flex gap-4">
        <label className="text-xs text-slate-500 flex items-center gap-2">Bars <input type="color" value={lineColor} onChange={(e) => setLineColor(e.target.value)} className="h-8 w-10 rounded cursor-pointer" /></label>
        <label className="text-xs text-slate-500 flex items-center gap-2">Background <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-8 w-10 rounded cursor-pointer" /></label>
      </div>

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white p-6 flex justify-center overflow-x-auto">
        <svg ref={svgRef} />
      </div>

      <button type="button" onClick={downloadSvg} disabled={!!error} className={btnPrimary}><Download className="w-4 h-4" /> Download SVG</button>
    </div>
  );
}

// 6. Random Number, Text & Username Generators
function RandomNumberTool() {
  const [min, setMin] = useState(1);
  const [max, setMax] = useState(100);
  const [count, setCount] = useState(5);
  const [unique, setUnique] = useState(true);
  const [results, setResults] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  const generate = () => {
    setError(null);
    if (min >= max) { setError('Minimum must be less than maximum.'); return; }
    const range = max - min + 1;
    if (unique && count > range) { setError(`Cannot pick ${count} unique integers from a range of ${range}.`); return; }
    const out: number[] = [];
    const seen = new Set<number>();
    while (out.length < Math.min(500, Math.max(1, count))) {
      const val = min + secureRandInt(range);
      if (unique && seen.has(val)) continue;
      seen.add(val);
      out.push(val);
    }
    setResults(out);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Minimum<input type="number" value={min} onChange={(e) => setMin(Number(e.target.value))} className={inputCls} /></label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Maximum<input type="number" value={max} onChange={(e) => setMax(Number(e.target.value))} className={inputCls} /></label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Quantity<input type="number" min={1} max={500} value={count} onChange={(e) => setCount(Number(e.target.value))} className={inputCls} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={unique} onChange={(e) => setUnique(e.target.checked)} className="accent-blue-600 w-4 h-4" /> Unique numbers only</label>
        <button type="button" onClick={generate} className={btnPrimary}><RefreshCw className="w-4 h-4" /> Generate</button>
        <CopyButton value={results.join(', ')} label="Copy" />
      </div>
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {results.length > 0 && (
        <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-5 font-mono text-lg font-bold text-blue-600 dark:text-blue-400 tabular-nums">
          {results.join('  ·  ')}
        </div>
      )}
    </div>
  );
}

const ADJECTIVES = ['swift', 'bright', 'clever', 'crisp', 'bold', 'silent', 'urban', 'solar', 'lunar', 'mint', 'pixel', 'nexus', 'north', 'azure', 'prime'];
const NOUNS = ['coder', 'studio', 'forge', 'spark', 'cloud', 'pilot', 'craft', 'pulse', 'atlas', 'logic', 'wave', 'byte', 'scout', 'haven', 'labs'];

function UsernameTextTool({ mode }: { mode: 'username' | 'random-text' }) {
  const [keyword, setKeyword] = useState('');
  const [length, setLength] = useState(24);
  const [count, setCount] = useState(8);
  const [items, setItems] = useState<string[]>([]);

  const generate = () => {
    if (mode === 'username') {
      const clean = keyword.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const list = Array.from({ length: Math.min(20, Math.max(1, count)) }, () => {
        const adj = ADJECTIVES[secureRandInt(ADJECTIVES.length)];
        const noun = NOUNS[secureRandInt(NOUNS.length)];
        const num = secureRandInt(900) + 100;
        return clean ? `${adj}_${clean}_${num}` : `${adj}_${noun}${num}`;
      });
      setItems(list);
    } else {
      const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      const list = Array.from({ length: Math.min(20, Math.max(1, count)) }, () =>
        Array.from({ length: Math.min(256, Math.max(4, length)) }, () => charset[secureRandInt(charset.length)]).join('')
      );
      setItems(list);
    }
  };

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        {mode === 'username' ? (
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Optional Keyword
            <input type="text" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="e.g. ali, dev, tech" className={inputCls} />
          </label>
        ) : (
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            String Length
            <input type="number" min={4} max={256} value={length} onChange={(e) => setLength(Number(e.target.value) || 24)} className={`${inputCls} w-28`} />
          </label>
        )}
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Count
          <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Number(e.target.value) || 8)} className={`${inputCls} w-24`} />
        </label>
        <button type="button" onClick={generate} className={btnPrimary}><RefreshCw className="w-4 h-4" /> Generate</button>
        <CopyButton value={items.join('\n')} label="Copy All" />
      </div>
      <div className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
        {items.map((it, i) => (
          <div key={`${it}-${i}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm font-mono">
            <span className="text-slate-900 dark:text-slate-100 break-all">{it}</span>
            <CopyButton value={it} size="xs" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function GeneratorToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'password-generator':
      return <PasswordGeneratorTool />;
    case 'strong-password-checker':
      return <PasswordCheckerTool />;
    case 'uuid-generator':
    case 'generator-uuid':
      return <UuidGeneratorTool />;
    case 'qr-code-generator':
    case 'generator-qr-code':
      return <QrCodeGeneratorTool />;
    case 'barcode-generator':
      return <BarcodeGeneratorTool />;
    case 'random-number-generator':
      return <RandomNumberTool />;
    case 'username-generator':
      return <UsernameTextTool mode="username" />;
    case 'random-text-generator':
      return <UsernameTextTool mode="random-text" />;
    case 'urdu-poetry-post-maker':
      return <UrduPoetryPostMakerTool />;
    default:
      return <PasswordGeneratorTool />;
  }
}
