import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { slugify, triggerTextDownload } from '../../../utils/format';
import { CopyButton } from '../../ui/CopyButton';
import { StatusBanner } from '../../ui/StatusBanner';
import { RomanUrduTypingPadTool } from './RomanUrduTypingPad';

const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';
const textareaCls =
  'w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-3.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';
const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';

function toTitleCase(s: string) {
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}
function toSentenceCase(s: string) {
  return s
    .toLowerCase()
    .replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (m) => m.toUpperCase());
}
function splitWords(s: string) {
  return s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

function decodeBase64Utf8(b64: string): string {
  const normalized = b64.trim().replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(normalized);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// Word / Character / Sentence Counter
function TextCounterTool({ slug }: { slug: string }) {
  const [text, setText] = useState('');

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    const chars = text.length;
    const charsNoSpaces = text.replace(/\s/g, '').length;
    const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0) : [];
    const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0) : [];
    const lines = text ? text.split('\n').length : 0;
    const uniqueWords = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)).size;
    const avgWordsPerSentence = sentences.length ? (words.length / sentences.length).toFixed(1) : '0';
    const longestSentence = sentences.reduce((max, s) => Math.max(max, s.trim().split(/\s+/).length), 0);
    const readMin = Math.ceil(words.length / 200);
    const bytes = new TextEncoder().encode(text).length;
    return { words: words.length, chars, charsNoSpaces, sentences: sentences.length, paragraphs: paragraphs.length, lines, uniqueWords, avgWordsPerSentence, longestSentence, readMin, bytes };
  }, [text]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        {(slug === 'sentence-counter'
          ? [
              { label: 'Sentences', val: stats.sentences },
              { label: 'Words', val: stats.words },
              { label: 'Avg Words / Sentence', val: stats.avgWordsPerSentence },
              { label: 'Longest Sentence (words)', val: stats.longestSentence },
            ]
          : slug === 'character-counter'
          ? [
              { label: 'Characters', val: stats.chars },
              { label: 'No Spaces', val: stats.charsNoSpaces },
              { label: 'UTF-8 Bytes', val: stats.bytes },
              { label: 'Lines', val: stats.lines },
            ]
          : [
              { label: 'Words', val: stats.words },
              { label: 'Characters', val: stats.chars },
              { label: 'Sentences', val: stats.sentences },
              { label: 'Reading Time', val: `${stats.readMin} min` },
            ]
        ).map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{item.val}</p>
          </div>
        ))}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type or paste your text here to analyze instantly..."
        rows={9}
        className={textareaCls}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        <span>Paragraphs: {stats.paragraphs} · Unique words: {stats.uniqueWords} · No-space chars: {stats.charsNoSpaces}</span>
        <div className="flex gap-2">
          <CopyButton value={text} label="Copy Text" size="xs" />
          <button type="button" onClick={() => setText('')} className={btnSecondary}>Clear</button>
        </div>
      </div>

      {slug === 'character-counter' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t border-slate-200 dark:border-[#1B263B]">
          {[
            { name: 'Meta Title', limit: 60 },
            { name: 'Meta Description', limit: 160 },
            { name: 'SMS (GSM-7)', limit: 160 },
            { name: 'X / Twitter Post', limit: 280 },
          ].map((c) => {
            const left = c.limit - stats.chars;
            return (
              <div key={c.name} className="rounded-lg border border-slate-200 dark:border-[#1B263B] px-3.5 py-2.5 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>{c.name}</span>
                  <span className="tabular-nums">{stats.chars}/{c.limit}</span>
                </div>
                <p className={`mt-1 font-medium tabular-nums ${left < 0 ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {left < 0 ? `${Math.abs(left)} over limit` : `${left} remaining`}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Case Converter / Upper / Lower
function CaseTool({ slug }: { slug: string }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');

  const apply = (mode: string) => {
    const words = splitWords(input);
    let next = input;
    switch (mode) {
      case 'upper': next = input.toUpperCase(); break;
      case 'lower': next = input.toLowerCase(); break;
      case 'title': next = toTitleCase(input); break;
      case 'sentence': next = toSentenceCase(input); break;
      case 'camel': next = words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join(''); break;
      case 'pascal': next = words.map((w) => w[0].toUpperCase() + w.slice(1)).join(''); break;
      case 'snake': next = words.join('_'); break;
      case 'kebab': next = words.join('-'); break;
    }
    setOutput(next);
  };

  const liveAuto =
    slug === 'uppercase-converter'
      ? input.toUpperCase()
      : slug === 'lowercase-converter'
      ? input.toLowerCase()
      : output;

  return (
    <div className="space-y-5">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste text to convert..."
        rows={6}
        className={textareaCls}
      />

      {slug === 'case-converter' && (
        <div className="flex flex-wrap gap-2">
          {[
            ['upper', 'UPPERCASE'],
            ['lower', 'lowercase'],
            ['title', 'Title Case'],
            ['sentence', 'Sentence case'],
            ['camel', 'camelCase'],
            ['pascal', 'PascalCase'],
            ['snake', 'snake_case'],
            ['kebab', 'kebab-case'],
          ].map(([m, label]) => (
            <button key={m} type="button" onClick={() => apply(m)} className={btnSecondary}>
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Result</span>
          <div className="flex gap-2">
            <CopyButton value={liveAuto} size="xs" />
            <button type="button" onClick={() => triggerTextDownload(liveAuto, 'converted-text.txt')} disabled={!liveAuto} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1B263B] px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Download
            </button>
          </div>
        </div>
        <textarea readOnly value={liveAuto} rows={6} className={textareaCls} />
      </div>
    </div>
  );
}

// Simple Text Transforms: Extra spaces, Reverser, Sorter, Duplicate Remover, Slug, Base64
function SimpleTransformTool({ slug }: { slug: string }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [caseSensitive, setCaseSensitive] = useState(false);

  const run = (variant?: string) => {
    setError(null);
    setInfo(null);
    try {
      if (slug === 'remove-extra-spaces') {
        const res = input
          .split('\n')
          .map((l) => l.replace(/[ \t]+/g, ' ').trim())
          .filter((l, i, arr) => (variant === 'no-blank' ? l.length > 0 : !(l === '' && arr[i - 1] === '')))
          .join('\n')
          .trim();
        setOutput(res);
        setInfo(`Reduced from ${input.length} to ${res.length} characters.`);
      } else if (slug === 'text-reverser') {
        if (variant === 'words') setOutput(input.split(/\s+/).reverse().join(' '));
        else if (variant === 'lines') setOutput(input.split('\n').map((l) => [...l].reverse().join('')).join('\n'));
        else setOutput([...input].reverse().join(''));
      } else if (slug === 'text-sorter') {
        const lines = input.split('\n').filter((l) => l.trim().length > 0);
        const sorted = [...lines];
        if (variant === 'az') sorted.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: caseSensitive ? 'variant' : 'base' }));
        else if (variant === 'za') sorted.sort((a, b) => b.localeCompare(a, undefined, { sensitivity: caseSensitive ? 'variant' : 'base' }));
        else if (variant === 'num') sorted.sort((a, b) => parseFloat(a) - parseFloat(b));
        else if (variant === 'len') sorted.sort((a, b) => a.length - b.length);
        else if (variant === 'shuffle') {
          for (let i = sorted.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
          }
        }
        setOutput(sorted.join('\n'));
        setInfo(`Sorted ${sorted.length} non-empty lines.`);
      } else if (slug === 'duplicate-line-remover') {
        const lines = input.split('\n');
        const seen = new Set<string>();
        const unique: string[] = [];
        for (const raw of lines) {
          const key = caseSensitive ? raw.trim() : raw.trim().toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            unique.push(raw);
          }
        }
        setOutput(unique.join('\n'));
        setInfo(`Removed ${lines.length - unique.length} duplicate line(s). Kept ${unique.length} unique.`);
      } else if (slug === 'text-to-base64') {
        setOutput(encodeBase64Utf8(input));
      } else if (slug === 'base64-to-text') {
        setOutput(decodeBase64Utf8(input));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid input for this operation.');
    }
  };

  const liveSlug = slug === 'slug-generator' || slug === 'seo-slug-generator' ? slugify(input) : '';
  const displayOut = slug === 'slug-generator' || slug === 'seo-slug-generator' ? liveSlug : output;

  return (
    <div className="space-y-5">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={
          slug === 'base64-to-text'
            ? 'Paste Base64 string to decode...'
            : slug === 'slug-generator' || slug === 'seo-slug-generator'
            ? 'Enter article headline or page title...'
            : 'Enter or paste text here...'
        }
        rows={6}
        className={textareaCls}
      />

      {(slug === 'text-sorter' || slug === 'duplicate-line-remover') && (
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} className="accent-blue-600 w-4 h-4" />
          Case-sensitive comparison
        </label>
      )}

      {slug !== 'slug-generator' && slug !== 'seo-slug-generator' && (
        <div className="flex flex-wrap gap-2">
          {slug === 'remove-extra-spaces' && (
            <>
              <button type="button" onClick={() => run('standard')} className={btnPrimary}>Clean Extra Spaces</button>
              <button type="button" onClick={() => run('no-blank')} className={btnSecondary}>Also Strip Blank Lines</button>
            </>
          )}
          {slug === 'text-reverser' && (
            <>
              <button type="button" onClick={() => run('chars')} className={btnPrimary}>Reverse Characters</button>
              <button type="button" onClick={() => run('words')} className={btnSecondary}>Reverse Word Order</button>
              <button type="button" onClick={() => run('lines')} className={btnSecondary}>Reverse Each Line</button>
            </>
          )}
          {slug === 'text-sorter' && (
            <>
              <button type="button" onClick={() => run('az')} className={btnPrimary}>Sort A–Z</button>
              <button type="button" onClick={() => run('za')} className={btnSecondary}>Sort Z–A</button>
              <button type="button" onClick={() => run('num')} className={btnSecondary}>Sort Numeric</button>
              <button type="button" onClick={() => run('len')} className={btnSecondary}>Sort by Length</button>
              <button type="button" onClick={() => run('shuffle')} className={btnSecondary}>Shuffle</button>
            </>
          )}
          {slug === 'duplicate-line-remover' && (
            <button type="button" onClick={() => run()} className={btnPrimary}>Remove Duplicate Lines</button>
          )}
          {slug === 'text-to-base64' && (
            <button type="button" onClick={() => run()} className={btnPrimary}>Encode to Base64</button>
          )}
          {slug === 'base64-to-text' && (
            <button type="button" onClick={() => run()} className={btnPrimary}>Decode Base64</button>
          )}
          <button type="button" onClick={() => { setInput(''); setOutput(''); setError(null); setInfo(null); }} className={btnSecondary}>Clear</button>
        </div>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {info && <StatusBanner variant="success">{info}</StatusBanner>}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Output</span>
          <CopyButton value={displayOut} size="xs" />
        </div>
        <textarea
          readOnly
          value={displayOut}
          rows={slug === 'slug-generator' || slug === 'seo-slug-generator' ? 2 : 6}
          className={`${textareaCls} font-mono`}
        />
      </div>
    </div>
  );
}

// Find and Replace
function FindReplaceTool() {
  const [text, setText] = useState('');
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [useRegex, setUseRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);

  const { result, count, error } = useMemo(() => {
    if (!find) return { result: text, count: 0, error: null };
    try {
      const flags = caseSensitive ? 'g' : 'gi';
      const re = useRegex ? new RegExp(find, flags) : new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);
      const matches = text.match(re);
      return { result: text.replace(re, replace), count: matches ? matches.length : 0, error: null };
    } catch (e) {
      return { result: text, count: 0, error: e instanceof Error ? e.message : 'Invalid pattern.' };
    }
  }, [text, find, replace, useRegex, caseSensitive]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Find
          <input type="text" value={find} onChange={(e) => setFind(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Replace with
          <input type="text" value={replace} onChange={(e) => setReplace(e.target.value)} className={inputCls} />
        </label>
      </div>
      <div className="flex flex-wrap gap-5 text-sm">
        <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
          <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} className="accent-blue-600 w-4 h-4" />
          Case sensitive
        </label>
        <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
          <input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} className="accent-blue-600 w-4 h-4" />
          Regular expression
        </label>
        {find && <span className="text-xs text-blue-600 dark:text-blue-400 self-center tabular-nums">{count} match(es) replaced</span>}
      </div>
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      <div className="grid gap-4 md:grid-cols-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Source text..." rows={8} className={textareaCls} />
        <div className="space-y-2">
          <textarea readOnly value={result} rows={8} className={textareaCls} />
          <div className="flex justify-end"><CopyButton value={result} label="Copy Result" size="xs" /></div>
        </div>
      </div>
    </div>
  );
}

// Text Diff Checker (LCS line diff)
function TextDiffTool() {
  const [left, setLeft] = useState('SmartTools PK\nLine two original\nShared line\nRemoved line');
  const [right, setRight] = useState('SmartTools PK\nLine two updated\nShared line\nAdded new line');

  const diff = useMemo(() => {
    const a = left.split('\n');
    const b = right.split('\n');
    const m = a.length;
    const n = b.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const out: { type: 'same' | 'del' | 'add'; line: string }[] = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) { out.push({ type: 'same', line: a[i] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', line: a[i] }); i++; }
      else { out.push({ type: 'add', line: b[j] }); j++; }
    }
    while (i < m) out.push({ type: 'del', line: a[i++] });
    while (j < n) out.push({ type: 'add', line: b[j++] });
    return out;
  }, [left, right]);

  const added = diff.filter((d) => d.type === 'add').length;
  const removed = diff.filter((d) => d.type === 'del').length;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          Original Text
          <textarea value={left} onChange={(e) => setLeft(e.target.value)} rows={7} className={`${textareaCls} font-mono text-xs`} />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          Updated Text
          <textarea value={right} onChange={(e) => setRight(e.target.value)} rows={7} className={`${textareaCls} font-mono text-xs`} />
        </label>
      </div>
      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        <span className="text-emerald-600 dark:text-emerald-400 font-medium">+{added} added</span> ·{' '}
        <span className="text-red-500 font-medium">-{removed} removed</span>
      </div>
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] overflow-hidden font-mono text-xs">
        {diff.map((d, idx) => (
          <div
            key={idx}
            className={`px-3.5 py-1.5 whitespace-pre-wrap break-words ${
              d.type === 'add'
                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                : d.type === 'del'
                ? 'bg-red-500/15 text-red-800 dark:text-red-200'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <span className="inline-block w-5 select-none opacity-60">
              {d.type === 'add' ? '+' : d.type === 'del' ? '-' : ' '}
            </span>
            {d.line || ' '}
          </div>
        ))}
      </div>
    </div>
  );
}

// Lorem Ipsum Generator
const LOREM_WORDS = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do',
  'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim',
  'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi',
  'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit',
  'voluptate', 'velit', 'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint',
  'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia', 'deserunt',
  'mollit', 'anim', 'id', 'est', 'laborum', 'vitae', 'turpis', 'massa', 'elementum', 'sagittis',
];

function LoremIpsumTool() {
  const [unit, setUnit] = useState<'paragraphs' | 'sentences' | 'words'>('paragraphs');
  const [count, setCount] = useState(3);
  const [output, setOutput] = useState('');

  const generate = () => {
    const pick = () => LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)];
    const makeSentence = (min = 8, max = 16) => {
      const len = min + Math.floor(Math.random() * (max - min));
      const words = Array.from({ length: len }, pick);
      words[0] = words[0][0].toUpperCase() + words[0].slice(1);
      return `${words.join(' ')}.`;
    };
    const makeParagraph = () => Array.from({ length: 4 + Math.floor(Math.random() * 3) }, () => makeSentence()).join(' ');

    if (unit === 'words') {
      setOutput(Array.from({ length: Math.min(500, Math.max(1, count)) }, pick).join(' '));
    } else if (unit === 'sentences') {
      setOutput(Array.from({ length: Math.min(50, Math.max(1, count)) }, () => makeSentence()).join(' '));
    } else {
      setOutput(Array.from({ length: Math.min(20, Math.max(1, count)) }, makeParagraph).join('\n\n'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Generate
          <input type="number" min={1} max={500} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} className={`${inputCls} w-28`} />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Type
          <select value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} className={inputCls}>
            <option value="paragraphs">Paragraphs</option>
            <option value="sentences">Sentences</option>
            <option value="words">Words</option>
          </select>
        </label>
        <button type="button" onClick={generate} className={btnPrimary}>Generate Text</button>
        <CopyButton value={output} label="Copy" />
      </div>
      <textarea readOnly value={output} placeholder="Click Generate Text to create placeholder copy..." rows={9} className={textareaCls} />
    </div>
  );
}

export default function TextToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'word-counter':
    case 'seo-word-counter':
    case 'character-counter':
    case 'sentence-counter':
      return <TextCounterTool slug={slug} />;
    case 'case-converter':
    case 'uppercase-converter':
    case 'lowercase-converter':
      return <CaseTool slug={slug} />;
    case 'find-and-replace':
      return <FindReplaceTool />;
    case 'text-diff-checker':
      return <TextDiffTool />;
    case 'lorem-ipsum-generator':
      return <LoremIpsumTool />;
    case 'roman-urdu-to-urdu':
      return <RomanUrduTypingPadTool />;
    default:
      return <SimpleTransformTool slug={slug} />;
  }
}
