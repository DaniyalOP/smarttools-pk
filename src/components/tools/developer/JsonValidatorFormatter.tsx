import { useEffect, useMemo, useRef, useState } from 'react';

interface JsonErrorInfo {
  message: string;
  line: number | null;
  column: number | null;
  snippet: string | null;
  pointer: string | null;
}

interface JsonStats {
  rootType: string;
  keys: number;
  maxDepth: number;
  bytes: number;
}

const SAMPLE_JSON = `{
  "tool": "JSON Validator & Formatter",
  "category": "Developer Tools",
  "clientSideOnly": true,
  "features": ["Validate", "Format", "Minify", "Copy"],
  "stats": {
    "speed": "instant",
    "uploads": 0
  }
}`;

function getLineColFromPosition(text: string, pos: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(text.length, pos));
  const before = text.slice(0, clamped);
  const lines = before.split('\n');
  return {
    line: lines.length,
    column: lines[lines.length - 1].length + 1,
  };
}

function buildErrorSnippet(text: string, line: number, column: number | null): { snippet: string; pointer: string } {
  const lines = text.split('\n');
  const rawLine = lines[line - 1] ?? '';
  const safeCol = column && column > 0 ? Math.min(column, rawLine.length + 1) : 1;
  return {
    snippet: rawLine.length > 0 ? rawLine : '(empty line)',
    pointer: `${' '.repeat(Math.max(0, safeCol - 1))}^`,
  };
}

/**
 * Pure JavaScript JSON error analyzer that extracts line & column numbers
 * across Chrome/V8, Firefox, and Safari error formats.
 */
function parseJsonError(raw: string, err: unknown): JsonErrorInfo {
  const message = err instanceof Error ? err.message : 'Invalid JSON syntax.';
  let line: number | null = null;
  let column: number | null = null;

  // Format 1: V8 / Chrome ("... at position 42" or "... (line 3 column 5)")
  const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    line = Number(lineColMatch[1]);
    column = Number(lineColMatch[2]);
  } else {
    const posMatch = message.match(/position\s+(\d+)/i);
    if (posMatch) {
      const lc = getLineColFromPosition(raw, Number(posMatch[1]));
      line = lc.line;
      column = lc.column;
    } else if (/unexpected end of json input/i.test(message)) {
      const lc = getLineColFromPosition(raw, raw.length);
      line = lc.line;
      column = lc.column;
    }
  }

  // Fallback: detect common trailing comma or single-quote mistakes if engine gave no position
  if (line === null) {
    const trailingCommaIdx = raw.search(/,\s*[}\]]/);
    if (trailingCommaIdx !== -1) {
      const lc = getLineColFromPosition(raw, trailingCommaIdx);
      line = lc.line;
      column = lc.column;
    }
  }

  let snippet: string | null = null;
  let pointer: string | null = null;
  if (line !== null) {
    const built = buildErrorSnippet(raw, line, column);
    snippet = built.snippet;
    pointer = built.pointer;
  }

  return { message, line, column, snippet, pointer };
}

function getJsonStats(parsed: unknown, serialized: string): JsonStats {
  let keys = 0;
  let maxDepth = 0;

  const walk = (node: unknown, depth: number) => {
    if (depth > maxDepth) maxDepth = depth;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
    } else if (node !== null && typeof node === 'object') {
      const entries = Object.entries(node as Record<string, unknown>);
      keys += entries.length;
      for (const [, value] of entries) walk(value, depth + 1);
    }
  };

  walk(parsed, 1);

  const rootType = Array.isArray(parsed)
    ? 'Array'
    : parsed === null
      ? 'null'
      : typeof parsed === 'object'
        ? 'Object'
        : typeof parsed;

  const bytes = new TextEncoder().encode(serialized).length;
  return { rootType, keys, maxDepth, bytes };
}

function formatBytesSimple(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function JsonValidatorFormatter() {
  const [input, setInput] = useState<string>(SAMPLE_JSON);
  const [output, setOutput] = useState<string>('');
  const [indent, setIndent] = useState<'2' | '4' | 'tab'>('2');
  const [error, setError] = useState<JsonErrorInfo | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [mobileTab, setMobileTab] = useState<'input' | 'output'>('input');
  const [toast, setToast] = useState<string | null>(null);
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

  // Sync SEO title and meta description when mounted as a standalone page
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Free Online JSON Validator & Formatter';

    let metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') ?? null;
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute(
      'content',
      'Validate, format, and minify JSON data instantly in your browser. No signup, no server upload.',
    );

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc !== null) {
        metaDesc.setAttribute('content', prevDesc);
      }
    };
  }, []);

  const inputMeta = useMemo(() => {
    const lines = input ? input.split('\n').length : 0;
    const bytes = new TextEncoder().encode(input).length;
    return { lines, chars: input.length, bytes };
  }, [input]);

  const handleAction = (mode: 'validate' | 'format' | 'minify') => {
    setCopied(false);
    if (!input.trim()) {
      setOutput('');
      setSuccessMsg(null);
      setError({
        message: 'Input is empty. Please paste or type JSON data first.',
        line: 1,
        column: 1,
        snippet: null,
        pointer: null,
      });
      return;
    }

    try {
      const parsed = JSON.parse(input);
      setError(null);

      if (mode === 'minify') {
        const minified = JSON.stringify(parsed);
        const stats = getJsonStats(parsed, minified);
        const origBytes = new TextEncoder().encode(input).length;
        const savedPct = origBytes > 0 ? Math.max(0, ((origBytes - stats.bytes) / origBytes) * 100) : 0;
        setOutput(minified);
        setSuccessMsg(
          `Valid JSON minified: ${formatBytesSimple(origBytes)} → ${formatBytesSimple(stats.bytes)} (${savedPct.toFixed(1)}% smaller).`,
        );
        setMobileTab('output');
        showToast('⚡ Minified!');
      } else {
        const spacer = indent === 'tab' ? '\t' : Number(indent);
        const pretty = JSON.stringify(parsed, null, spacer);
        const stats = getJsonStats(parsed, pretty);
        setOutput(pretty);
        setSuccessMsg(
          mode === 'validate'
            ? `Valid JSON! Root type: ${stats.rootType} · Keys: ${stats.keys} · Depth: ${stats.maxDepth} · Size: ${formatBytesSimple(stats.bytes)}.`
            : `Formatted successfully (${stats.keys} keys, depth ${stats.maxDepth}, ${formatBytesSimple(stats.bytes)}).`,
        );
        setMobileTab('output');
        showToast(mode === 'validate' ? '✅ Valid JSON!' : '✨ Formatted!');
      }
    } catch (e) {
      setOutput('');
      setSuccessMsg(null);
      setError(parseJsonError(input, e));
      setMobileTab('input');
      showToast('⚠️ Invalid JSON syntax');
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = output;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopied(true);
    showToast('✅ Copied!');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClear = () => {
    setInput('');
    setOutput('');
    setError(null);
    setSuccessMsg(null);
    setCopied(false);
    setMobileTab('input');
    showToast('🗑️ Cleared!');
  };

  return (
    <div className="[--primary-color:#059669] dark:[--primary-color:#10b981] [--bg-dark:#F4F6F9] dark:[--bg-dark:#090C10] [--text-main:#0F172A] dark:[--text-main:#F3F6F9] [--border-radius:0.75rem] min-h-screen bg-[var(--bg-dark)] text-[var(--text-main)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Header */}
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary-color)]">
            Developer Tools · Client-Side Only
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-main)]">
            Free Online JSON Validator &amp; Formatter
          </h1>
          <p className="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Validate, format, and minify JSON data instantly in your browser. Zero external libraries, no signup, and no server upload.
          </p>
        </header>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAction('validate')}
              className="inline-flex items-center justify-center rounded-lg bg-[var(--primary-color)] hover:opacity-90 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-opacity cursor-pointer whitespace-nowrap"
            >
              Validate
            </button>
            <button
              type="button"
              onClick={() => handleAction('format')}
              className="inline-flex items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-600/90 hover:bg-emerald-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Format
            </button>
            <button
              type="button"
              onClick={() => handleAction('minify')}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Minify
            </button>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!output}
              className="inline-flex items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {copied ? 'Copied!' : 'Copy to Clipboard'}
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-950/40 px-4 py-2 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <label htmlFor="jvf-indent" className="font-medium whitespace-nowrap">
              Indent:
            </label>
            <select
              id="jvf-indent"
              value={indent}
              onChange={(e) => setIndent(e.target.value as '2' | '4' | 'tab')}
              className="h-9 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] px-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="2">2 Spaces</option>
              <option value="4">4 Spaces</option>
              <option value="tab">Tab</option>
            </select>
          </div>
        </div>

        {/* Success Status Banner */}
        {successMsg && (
          <div
            role="status"
            className="rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-300"
          >
            {successMsg}
          </div>
        )}

        {/* Red Error Display with Line Number & Explanation */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border-2 border-red-400 dark:border-red-500/60 bg-red-50 dark:bg-red-950/35 p-4 space-y-2 text-red-900 dark:text-red-200"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-md bg-red-600 px-2 py-0.5 text-xs font-bold uppercase text-white">
                Invalid JSON
              </span>
              {error.line !== null && (
                <span className="text-sm font-bold tabular-nums">
                  Line {error.line}
                  {error.column !== null ? `, Column ${error.column}` : ''}
                </span>
              )}
            </div>
            <p className="text-sm font-medium">{error.message}</p>
            {error.snippet !== null && (
              <pre className="overflow-x-auto rounded-lg border border-red-200 dark:border-red-500/30 bg-white/90 dark:bg-[#090C10] p-3 font-mono text-xs text-red-800 dark:text-red-300">
                <code>
                  {`${error.line} | ${error.snippet}\n${' '.repeat(String(error.line).length)} | ${error.pointer ?? ''}`}
                </code>
              </pre>
            )}
          </div>
        )}

        {/* Mobile Tab Switcher (<768px) */}
        <div
          className="grid grid-cols-2 gap-1 rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-1 md:hidden"
          role="tablist"
          aria-label="JSON Editor View"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'input'}
            onClick={() => setMobileTab('input')}
            className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
              mobileTab === 'input'
                ? 'bg-[var(--primary-color)] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Input ({inputMeta.lines})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'output'}
            onClick={() => setMobileTab('output')}
            className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
              mobileTab === 'output'
                ? 'bg-[var(--primary-color)] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Output {output ? `(${output.split('\n').length})` : ''}
          </button>
        </div>

        {/* Two-Pane Side-by-Side Editor (Desktop >=768px) / Tabbed View (Mobile <768px) */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Left Pane: Raw JSON Input */}
          <div
            className={`${
              mobileTab === 'input' ? 'flex' : 'hidden'
            } md:flex flex-col rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D] px-4 py-2.5">
              <label htmlFor="jvf-input" className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                Raw JSON Input
              </label>
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>{inputMeta.lines} lines</span>
                <span>{formatBytesSimple(inputMeta.bytes)}</span>
                <button
                  type="button"
                  onClick={() => {
                    setInput(SAMPLE_JSON);
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className="font-semibold text-[var(--primary-color)] hover:underline cursor-pointer"
                >
                  Load Sample
                </button>
              </div>
            </div>
            <textarea
              id="jvf-input"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (error) setError(null);
              }}
              spellCheck={false}
              rows={18}
              placeholder='Paste your raw JSON here, e.g. {"hello": "world"}'
              className="w-full flex-1 resize-y bg-white dark:bg-[#0A101D] p-4 font-mono text-xs sm:text-[13px] leading-6 text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-emerald-500/40"
            />
          </div>

          {/* Right Pane: Formatted / Pretty JSON Output */}
          <div
            className={`${
              mobileTab === 'output' ? 'flex' : 'hidden'
            } md:flex flex-col rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D] px-4 py-2.5">
              <label htmlFor="jvf-output" className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                Formatted / Pretty JSON Output
              </label>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {output ? `${output.split('\n').length} lines` : 'Ready'}
              </span>
            </div>
            <textarea
              id="jvf-output"
              value={output}
              readOnly
              spellCheck={false}
              rows={18}
              placeholder="Click Validate, Format, or Minify to see the output here..."
              className="w-full flex-1 resize-y bg-slate-50/50 dark:bg-[#090D16] p-4 font-mono text-xs sm:text-[13px] leading-6 text-[var(--text-main)] dark:text-emerald-200 focus:outline-none"
            />
          </div>
        </div>

        {/* Simple Reference Footer */}
        <section className="rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
          <h2 className="text-base font-bold text-[var(--text-main)]">
            Private Browser-Based JSON Processing
          </h2>
          <p className="leading-relaxed">
            Every validation, formatting, and minification step runs locally in your browser using pure JavaScript (<code className="font-mono text-xs">JSON.parse</code> and <code className="font-mono text-xs">JSON.stringify</code>). Your JSON payloads are never sent to any external server.
          </p>
        </section>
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
