import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

type RegexFlag = 'g' | 'i' | 'm' | 's' | 'u';

interface FlagOption {
  flag: RegexFlag;
  name: string;
  desc: string;
}

interface MatchEntry {
  index: number;
  end: number;
  fullMatch: string;
  groups: (string | undefined)[];
  namedGroups: Record<string, string | undefined>;
}

interface PresetExample {
  label: string;
  pattern: string;
  flags: RegexFlag[];
  sample: string;
}

const FLAG_OPTIONS: FlagOption[] = [
  { flag: 'g', name: 'Global', desc: 'Find all matches rather than stopping after the first match' },
  { flag: 'i', name: 'Case-insensitive', desc: 'Match letters regardless of upper or lower case' },
  { flag: 'm', name: 'Multiline', desc: '^ and $ match start/end of every line' },
  { flag: 's', name: 'DotAll', desc: 'Allow dot (.) to match newline characters' },
  { flag: 'u', name: 'Unicode', desc: 'Enable full Unicode matching and strict escape rules' },
];

const PRESETS: PresetExample[] = [
  {
    label: 'Emails',
    pattern: '([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
    flags: ['g'],
    sample:
      'Contact support@smarttools.pk or reach billing@example.com for details.\nInvalid: user@, @domain.com, hello world.',
  },
  {
    label: 'Dates (YYYY-MM-DD)',
    pattern: '(\\d{4})-(\\d{2})-(\\d{2})',
    flags: ['g'],
    sample: 'Project kickoff: 2026-07-01\nReview milestone: 2026-10-15\nFinal release: 2027-01-01',
  },
  {
    label: 'URLs',
    pattern: 'https?://([\\w.-]+)(/[^\\s]*)?',
    flags: ['g', 'i'],
    sample: 'Visit https://smarttools-pk-n1a7.vercel.app/tools/regex-tester-debugger or http://example.org/docs.',
  },
  {
    label: 'Hex Colors',
    pattern: '#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\\b',
    flags: ['g'],
    sample: 'Palette: primary #059669, dark #090C10, accent #34d399, short #fff.',
  },
];

const CHEAT_SHEET: { category: string; items: { token: string; desc: string }[] }[] = [
  {
    category: 'Character Classes',
    items: [
      { token: '.', desc: 'Any char except newline' },
      { token: '\\d', desc: 'Digit (0–9)' },
      { token: '\\w', desc: 'Word char (a–z, 0–9, _)' },
      { token: '\\s', desc: 'Whitespace / tab / newline' },
      { token: '[abc]', desc: 'Match a, b, or c' },
      { token: '[^abc]', desc: 'Not a, b, or c' },
    ],
  },
  {
    category: 'Anchors',
    items: [
      { token: '^', desc: 'Start of string / line' },
      { token: '$', desc: 'End of string / line' },
      { token: '\\b', desc: 'Word boundary' },
    ],
  },
  {
    category: 'Quantifiers',
    items: [
      { token: '*', desc: '0 or more times' },
      { token: '+', desc: '1 or more times' },
      { token: '?', desc: '0 or 1 time (optional)' },
      { token: '{n}', desc: 'Exactly n times' },
      { token: '{n,m}', desc: 'Between n and m times' },
    ],
  },
  {
    category: 'Groups & Alternation',
    items: [
      { token: '(abc)', desc: 'Capture group' },
      { token: '(?:abc)', desc: 'Non-capturing group' },
      { token: '(?<name>x)', desc: 'Named capture group' },
      { token: 'a|b', desc: 'Match a or b' },
    ],
  },
];

const MAX_MATCHES = 500;

export default function RegexTesterDebugger() {
  const [pattern, setPattern] = useState<string>(PRESETS[0].pattern);
  const [flags, setFlags] = useState<RegexFlag[]>(['g']);
  const [testString, setTestString] = useState<string>(PRESETS[0].sample);
  const [debounced, setDebounced] = useState<{
    pattern: string;
    flags: RegexFlag[];
    testString: string;
  }>({ pattern: PRESETS[0].pattern, flags: ['g'], testString: PRESETS[0].sample });
  const [isDebouncing, setIsDebouncing] = useState<boolean>(false);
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

  // Debounce regex execution & highlighting by 300ms to prevent UI jank on every keystroke
  useEffect(() => {
    setIsDebouncing(true);
    const timer = window.setTimeout(() => {
      setDebounced({ pattern, flags, testString });
      setIsDebouncing(false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [pattern, flags, testString]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Free Online Regex Tester & Cheat Sheet';

    let metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') ?? null;
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute(
      'content',
      'Test and debug regular expressions instantly with real-time highlighting and match groups.',
    );

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc !== null) {
        metaDesc.setAttribute('content', prevDesc);
      }
    };
  }, []);

  const flagString = useMemo(() => flags.join(''), [flags]);
  const debouncedFlagString = useMemo(() => debounced.flags.join(''), [debounced.flags]);

  const toggleFlag = (f: RegexFlag) => {
    setFlags((prev) =>
      prev.includes(f) ? prev.filter((item) => item !== f) : [...prev, f],
    );
  };

  const insertToken = (token: string) => {
    setPattern((prev) => prev + token);
  };

  const handleCopyText = async (text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    showToast(`✅ ${label}`);
  };

  const evaluation = useMemo<{
    matches: MatchEntry[];
    error: string | null;
    truncated: boolean;
    maxGroupCount: number;
    namedGroupKeys: string[];
  }>(() => {
    if (!debounced.pattern) {
      return { matches: [], error: null, truncated: false, maxGroupCount: 0, namedGroupKeys: [] };
    }

    try {
      const regex = new RegExp(debounced.pattern, debouncedFlagString);
      const matches: MatchEntry[] = [];
      let truncated = false;
      let maxGroupCount = 0;
      const namedSet = new Set<string>();

      if (debounced.flags.includes('g')) {
        let m: RegExpExecArray | null;
        while ((m = regex.exec(debounced.testString)) !== null) {
          if (matches.length >= MAX_MATCHES) {
            truncated = true;
            break;
          }
          const groups = m.slice(1);
          if (groups.length > maxGroupCount) maxGroupCount = groups.length;
          const namedGroups = m.groups ? { ...m.groups } : {};
          Object.keys(namedGroups).forEach((k) => namedSet.add(k));

          matches.push({
            index: m.index,
            end: m.index + m[0].length,
            fullMatch: m[0],
            groups,
            namedGroups,
          });

          // Guard against zero-length match infinite loops
          if (m[0].length === 0) {
            regex.lastIndex += 1;
            if (regex.lastIndex > debounced.testString.length) break;
          }
        }
      } else {
        const m = regex.exec(debounced.testString);
        if (m) {
          const groups = m.slice(1);
          maxGroupCount = groups.length;
          const namedGroups = m.groups ? { ...m.groups } : {};
          Object.keys(namedGroups).forEach((k) => namedSet.add(k));
          matches.push({
            index: m.index,
            end: m.index + m[0].length,
            fullMatch: m[0],
            groups,
            namedGroups,
          });
        }
      }

      return {
        matches,
        error: null,
        truncated,
        maxGroupCount,
        namedGroupKeys: Array.from(namedSet),
      };
    } catch (e) {
      return {
        matches: [],
        error: e instanceof Error ? e.message : 'Invalid regular expression.',
        truncated: false,
        maxGroupCount: 0,
        namedGroupKeys: [],
      };
    }
  }, [debounced.pattern, debouncedFlagString, debounced.flags, debounced.testString]);

  const highlightedNodes = useMemo<ReactNode[]>(() => {
    if (!debounced.testString) return [];
    if (evaluation.error || evaluation.matches.length === 0) {
      return [debounced.testString];
    }

    const nodes: ReactNode[] = [];
    let cursor = 0;

    evaluation.matches.forEach((m, i) => {
      if (m.index < cursor) return;
      if (m.index > cursor) {
        nodes.push(<span key={`t-${i}`}>{debounced.testString.slice(cursor, m.index)}</span>);
      }

      const colorClass =
        i % 2 === 0
          ? 'bg-emerald-300/60 dark:bg-emerald-500/40 text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/50'
          : 'bg-sky-300/60 dark:bg-sky-500/40 text-sky-950 dark:text-sky-100 ring-1 ring-sky-500/50';

      if (m.fullMatch.length === 0) {
        nodes.push(
          <span
            key={`z-${i}`}
            title={`Zero-width match #${i + 1} at index ${m.index}`}
            className="inline-block h-4 w-0.5 align-middle bg-amber-500"
          />,
        );
      } else {
        nodes.push(
          <mark
            key={`m-${i}`}
            title={`Match #${i + 1} (index ${m.index}–${m.end})`}
            className={`rounded px-0.5 ${colorClass}`}
          >
            {m.fullMatch}
          </mark>,
        );
      }

      cursor = m.end;
    });

    if (cursor < debounced.testString.length) {
      nodes.push(<span key="tail">{debounced.testString.slice(cursor)}</span>);
    }

    return nodes;
  }, [debounced.testString, evaluation.error, evaluation.matches]);

  return (
    <div className="[--primary-color:#059669] dark:[--primary-color:#10b981] [--bg-dark:#F4F6F9] dark:[--bg-dark:#090C10] [--text-main:#0F172A] dark:[--text-main:#F3F6F9] [--border-radius:0.75rem] min-h-screen bg-[var(--bg-dark)] text-[var(--text-main)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Header */}
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary-color)]">
            Developer Tools · Native JS RegExp · 300ms Debounced
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-main)]">
            Free Online Regex Tester &amp; Cheat Sheet
          </h1>
          <p className="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Test and debug regular expressions instantly in your browser with debounced real-time match highlighting, interactive flags, capture groups, and a clickable reference cheat sheet.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Main Workspace */}
          <div className="lg:col-span-8 space-y-5">
            {/* Pattern & Flags Card */}
            <div className="rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="rtd-pattern" className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                    Regular Expression Pattern
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={!pattern}
                      onClick={() => handleCopyText(`/${pattern}/${flagString}`, 'Copied pattern!')}
                      className="text-xs font-semibold text-[var(--primary-color)] hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Copy Pattern
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPattern('');
                        setTestString('');
                        showToast('🧹 Cleared!');
                      }}
                      className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="flex items-center rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] px-3 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20">
                  <span className="select-none font-mono text-base font-bold text-slate-400">/</span>
                  <input
                    id="rtd-pattern"
                    type="text"
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    spellCheck={false}
                    placeholder="Enter regex pattern, e.g. \b\w+\b"
                    className="h-11 w-full bg-transparent px-2 font-mono text-sm text-slate-900 dark:text-emerald-200 focus:outline-none"
                  />
                  <span className="select-none font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    /{flagString}
                  </span>
                </div>
              </div>

              {/* Flags Selector */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Flags Selector
                </p>
                <div className="flex flex-wrap gap-2">
                  {FLAG_OPTIONS.map((opt) => {
                    const active = flags.includes(opt.flag);
                    return (
                      <button
                        key={opt.flag}
                        type="button"
                        onClick={() => toggleFlag(opt.flag)}
                        title={opt.desc}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-400/60'
                        }`}
                      >
                        <code className="font-mono font-bold">{opt.flag}</code>
                        <span>{opt.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Presets */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-[#1B263B]">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                  Examples:
                </span>
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setPattern(p.pattern);
                      setFlags(p.flags);
                      setTestString(p.sample);
                    }}
                    className="rounded-md border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-emerald-500/60 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Error or Match Summary Banner */}
            {evaluation.error ? (
              <div
                role="alert"
                className="rounded-xl border-2 border-red-400 dark:border-red-500/60 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-sm font-medium text-red-800 dark:text-red-200"
              >
                <strong className="mr-2 uppercase text-xs rounded bg-red-600 px-1.5 py-0.5 text-white">
                  Regex Error
                </strong>
                {evaluation.error}
              </div>
            ) : (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] px-4 py-2.5 text-xs sm:text-sm"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Matches Found:{' '}
                  <strong className={evaluation.matches.length > 0 ? 'text-emerald-600 dark:text-emerald-400 tabular-nums' : 'text-slate-500 tabular-nums'}>
                    {evaluation.matches.length}
                    {evaluation.truncated ? '+' : ''}
                  </strong>
                </span>
                {evaluation.truncated && (
                  <span className="text-xs text-amber-600 dark:text-amber-400">
                    Showing first {MAX_MATCHES} matches for smooth performance.
                  </span>
                )}
              </div>
            )}

            {/* Test String Input */}
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D] px-4 py-2.5">
                <label htmlFor="rtd-test" className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  Test String Input
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {testString.length} chars
                </span>
              </div>
              <textarea
                id="rtd-test"
                value={testString}
                onChange={(e) => setTestString(e.target.value)}
                spellCheck={false}
                rows={7}
                placeholder="Paste or type your test string here..."
                className="w-full resize-y bg-white dark:bg-[#0A101D] p-4 font-mono text-xs sm:text-[13px] leading-6 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-emerald-500/40"
              />
            </div>

            {/* Real-Time Match Highlighting Preview */}
            <div className="rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D] px-4 py-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  Real-Time Match Highlighting
                </h2>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {isDebouncing ? 'Updating (300ms)...' : 'Hover a match for index'}
                  </span>
                  {evaluation.matches.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          evaluation.matches.map((m) => m.fullMatch).join('\n'),
                          `Copied ${evaluation.matches.length} matches!`,
                        )
                      }
                      className="text-xs font-semibold text-[var(--primary-color)] hover:underline cursor-pointer"
                    >
                      Copy Matches
                    </button>
                  )}
                </div>
              </div>
              <div className="min-h-[120px] whitespace-pre-wrap break-words bg-slate-50/40 dark:bg-[#090D16] p-4 font-mono text-xs sm:text-[13px] leading-7 text-slate-800 dark:text-slate-200">
                {debounced.testString ? highlightedNodes : (
                  <span className="text-slate-400">Enter a test string above to highlight matches...</span>
                )}
              </div>
            </div>

            {/* Match Groups Table */}
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
              <div className="border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D] px-4 py-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  Match Groups Table
                </h2>
              </div>

              {evaluation.matches.length === 0 ? (
                <p className="p-4 text-sm text-slate-500 dark:text-slate-400">
                  No matches found yet. Adjust your pattern, flags, or test string above.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="border-b border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-3.5 py-2.5 text-left font-semibold whitespace-nowrap">#</th>
                        <th className="px-3.5 py-2.5 text-left font-semibold whitespace-nowrap">Index</th>
                        <th className="px-3.5 py-2.5 text-left font-semibold whitespace-nowrap">Group 0 (Full)</th>
                        {Array.from({ length: evaluation.maxGroupCount }).map((_, gi) => (
                          <th key={gi} className="px-3.5 py-2.5 text-left font-semibold whitespace-nowrap">
                            Group {gi + 1}
                          </th>
                        ))}
                        {evaluation.namedGroupKeys.map((k) => (
                          <th key={k} className="px-3.5 py-2.5 text-left font-semibold whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                            {`?<${k}>`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1B263B] font-mono">
                      {evaluation.matches.map((m, mi) => (
                        <tr key={mi} className="hover:bg-slate-50/70 dark:hover:bg-[#111827]/50">
                          <td className="px-3.5 py-2 text-slate-500 tabular-nums">{mi + 1}</td>
                          <td className="px-3.5 py-2 text-slate-500 tabular-nums whitespace-nowrap">
                            {m.index}–{m.end}
                          </td>
                          <td className="px-3.5 py-2 font-semibold text-emerald-700 dark:text-emerald-400 break-all">
                            {m.fullMatch === '' ? <span className="text-amber-500">(empty)</span> : m.fullMatch}
                          </td>
                          {Array.from({ length: evaluation.maxGroupCount }).map((_, gi) => {
                            const g = m.groups[gi];
                            return (
                              <td key={gi} className="px-3.5 py-2 text-slate-800 dark:text-slate-200 break-all">
                                {g === undefined ? (
                                  <span className="text-slate-400 italic">undefined</span>
                                ) : g === '' ? (
                                  <span className="text-amber-500">(empty)</span>
                                ) : (
                                  g
                                )}
                              </td>
                            );
                          })}
                          {evaluation.namedGroupKeys.map((k) => {
                            const ng = m.namedGroups[k];
                            return (
                              <td key={k} className="px-3.5 py-2 text-sky-700 dark:text-sky-300 break-all">
                                {ng === undefined ? (
                                  <span className="text-slate-400 italic">undefined</span>
                                ) : (
                                  ng
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Quick Reference Cheat Sheet Sidebar */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-4 sm:p-5 space-y-4 lg:sticky lg:top-20">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Quick Reference Cheat Sheet
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any token to append it to your pattern.
                </p>
              </div>

              <div className="space-y-4">
                {CHEAT_SHEET.map((section) => (
                  <div key={section.category} className="space-y-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      {section.category}
                    </h3>
                    <div className="divide-y divide-slate-100 dark:divide-[#1B263B] rounded-lg border border-slate-200/80 dark:border-[#1B263B] overflow-hidden">
                      {section.items.map((item) => (
                        <button
                          key={item.token}
                          type="button"
                          onClick={() => insertToken(item.token)}
                          className="flex w-full items-center justify-between gap-3 bg-slate-50/60 dark:bg-[#0A101D] px-3 py-2 text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                        >
                          <code className="rounded bg-slate-200/80 dark:bg-[#1B263B] px-1.5 py-0.5 font-mono text-xs font-bold text-slate-900 dark:text-emerald-300 shrink-0">
                            {item.token}
                          </code>
                          <span className="text-xs text-slate-600 dark:text-slate-400 text-right">
                            {item.desc}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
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
