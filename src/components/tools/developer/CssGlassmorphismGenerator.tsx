import { useEffect, useMemo, useRef, useState } from 'react';

interface GlassPreset {
  id: string;
  name: string;
  desc: string;
  blur: number;
  transparency: number; // 0 to 100 (% opacity)
  borderRadius: number;
  shadow: number; // 0 to 100 (% shadow intensity)
  borderOpacity: number; // 0 to 100
  tintHex: string;
  gradStart: string;
  gradEnd: string;
  gradAngle: number;
}

const PRESETS: GlassPreset[] = [
  {
    id: 'frosted-emerald',
    name: 'Frosted Emerald',
    desc: 'Crisp dark glass over emerald-teal glow',
    blur: 16,
    transparency: 16,
    borderRadius: 20,
    shadow: 35,
    borderOpacity: 24,
    tintHex: '#ffffff',
    gradStart: '#059669',
    gradEnd: '#0f172a',
    gradAngle: 135,
  },
  {
    id: 'sunset-prism',
    name: 'Sunset Prism',
    desc: 'Warm coral-indigo translucent card',
    blur: 14,
    transparency: 22,
    borderRadius: 24,
    shadow: 30,
    borderOpacity: 32,
    tintHex: '#ffffff',
    gradStart: '#f43f5e',
    gradEnd: '#4f46e5',
    gradAngle: 120,
  },
  {
    id: 'midnight-obsidian',
    name: 'Midnight Obsidian',
    desc: 'Deep smoked glass with soft blue rim',
    blur: 20,
    transparency: 42,
    borderRadius: 16,
    shadow: 55,
    borderOpacity: 16,
    tintHex: '#0f172a',
    gradStart: '#0284c7',
    gradEnd: '#090c10',
    gradAngle: 150,
  },
  {
    id: 'arctic-crystal',
    name: 'Arctic Crystal',
    desc: 'Bright icy glass over cyan gradient',
    blur: 12,
    transparency: 28,
    borderRadius: 18,
    shadow: 22,
    borderOpacity: 40,
    tintHex: '#e0f2fe',
    gradStart: '#06b6d4',
    gradEnd: '#3b82f6',
    gradAngle: 135,
  },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export default function CssGlassmorphismGenerator() {
  const [blur, setBlur] = useState<number>(PRESETS[0].blur);
  const [transparency, setTransparency] = useState<number>(PRESETS[0].transparency);
  const [borderRadius, setBorderRadius] = useState<number>(PRESETS[0].borderRadius);
  const [shadow, setShadow] = useState<number>(PRESETS[0].shadow);
  const [borderOpacity, setBorderOpacity] = useState<number>(PRESETS[0].borderOpacity);
  const [tintHex, setTintHex] = useState<string>(PRESETS[0].tintHex);
  const [gradStart, setGradStart] = useState<string>(PRESETS[0].gradStart);
  const [gradEnd, setGradEnd] = useState<string>(PRESETS[0].gradEnd);
  const [gradAngle, setGradAngle] = useState<number>(PRESETS[0].gradAngle);
  const [activePreset, setActivePreset] = useState<string>(PRESETS[0].id);
  const [copied, setCopied] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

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
    document.title = 'Free CSS Glassmorphism & Gradient Generator';

    let metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') ?? null;
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute(
      'content',
      'Generate modern glassmorphism and gradient CSS code with live preview. Copy and paste ready.',
    );

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc !== null) {
        metaDesc.setAttribute('content', prevDesc);
      }
    };
  }, []);

  const computed = useMemo(() => {
    const { r, g, b } = hexToRgb(tintHex);
    const alpha = +(transparency / 100).toFixed(2);
    const borderAlpha = +(borderOpacity / 100).toFixed(2);
    const shadowAlpha = +(shadow / 100).toFixed(2);
    const shadowBlur = Math.round(12 + shadow * 0.45);
    const shadowY = Math.round(4 + shadow * 0.22);

    const bgRgba = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    const borderRgba = `rgba(255, 255, 255, ${borderAlpha})`;
    const boxShadow =
      shadow > 0
        ? `0 ${shadowY}px ${shadowBlur}px rgba(0, 0, 0, ${shadowAlpha})`
        : 'none';
    const gradient = `linear-gradient(${gradAngle}deg, ${gradStart}, ${gradEnd})`;

    return {
      bgRgba,
      borderRgba,
      boxShadow,
      gradient,
      alpha,
      borderAlpha,
      shadowAlpha,
      blurVal: `${blur}px`,
      radiusVal: `${borderRadius}px`,
    };
  }, [blur, transparency, borderRadius, shadow, borderOpacity, tintHex, gradStart, gradEnd, gradAngle]);

  // Apply CSS custom properties directly to the preview DOM nodes
  useEffect(() => {
    const stage = stageRef.current;
    if (stage) {
      stage.style.setProperty('--g-grad', computed.gradient);
      stage.style.background = 'var(--g-grad)';
    }
    const card = cardRef.current;
    if (card) {
      card.style.setProperty('--g-bg', computed.bgRgba);
      card.style.setProperty('--g-blur', computed.blurVal);
      card.style.setProperty('--g-radius', computed.radiusVal);
      card.style.setProperty('--g-border', computed.borderRgba);
      card.style.setProperty('--g-shadow', computed.boxShadow);
      card.style.background = 'var(--g-bg)';
      card.style.backdropFilter = 'blur(var(--g-blur))';
      (card.style as CSSStyleDeclaration & { webkitBackdropFilter: string }).webkitBackdropFilter = 'blur(var(--g-blur))';
      card.style.borderRadius = 'var(--g-radius)';
      card.style.border = '1px solid var(--g-border)';
      card.style.boxShadow = 'var(--g-shadow)';
    }
  }, [computed]);

  const cssCode = useMemo(() => {
    return `:root {
  --glass-bg: ${computed.bgRgba};
  --glass-blur: ${computed.blurVal};
  --glass-radius: ${computed.radiusVal};
  --glass-border: 1px solid ${computed.borderRgba};
  --glass-shadow: ${computed.boxShadow};
  --bg-gradient: ${computed.gradient};
}

.glass-background {
  background: var(--bg-gradient);
}

.glass-card {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  border-radius: var(--glass-radius);
  border: var(--glass-border);
  box-shadow: var(--glass-shadow);
}`;
  }, [computed]);

  const applyPreset = (p: GlassPreset) => {
    setActivePreset(p.id);
    setBlur(p.blur);
    setTransparency(p.transparency);
    setBorderRadius(p.borderRadius);
    setShadow(p.shadow);
    setBorderOpacity(p.borderOpacity);
    setTintHex(p.tintHex);
    setGradStart(p.gradStart);
    setGradEnd(p.gradEnd);
    setGradAngle(p.gradAngle);
    setCopied(false);
    showToast(`🎨 Applied "${p.name}"`);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cssCode);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = cssCode;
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

  const isDarkTint = (() => {
    const { r, g, b } = hexToRgb(tintHex);
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luma < 0.45 && transparency > 30;
  })();

  return (
    <div className="[--primary-color:#059669] dark:[--primary-color:#10b981] [--bg-dark:#F4F6F9] dark:[--bg-dark:#090C10] [--text-main:#0F172A] dark:[--text-main:#F3F6F9] [--border-radius:0.75rem] min-h-screen bg-[var(--bg-dark)] text-[var(--text-main)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Header */}
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary-color)]">
            Developer Tools · CSS Variables + JS
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-main)]">
            Free CSS Glassmorphism &amp; Gradient Generator
          </h1>
          <p className="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Generate modern glassmorphism and gradient CSS code with live preview. Adjust blur, transparency, border radius, shadow, and colors, then copy and paste ready CSS variables.
          </p>
        </header>

        {/* Ready-Made Presets */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Ready-Made Presets
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PRESETS.map((p) => {
              const selected = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] hover:border-emerald-400/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {p.name}
                    </span>
                    <span
                      className="h-4 w-4 rounded-full border border-white/40 shrink-0"
                      style={{ background: `linear-gradient(135deg, ${p.gradStart}, ${p.gradEnd})` }}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {p.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Grid: Live Preview + Controls */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Live Preview Box + CSS Code Output */}
          <div className="lg:col-span-7 space-y-5">
            {/* Live Preview Stage */}
            <div
              ref={stageRef}
              className="relative flex min-h-[340px] sm:min-h-[380px] items-center justify-center overflow-hidden rounded-2xl border border-slate-200 dark:border-[#1B263B] p-6 sm:p-10 bg-gradient-to-br from-emerald-600 to-slate-900"
            >
              {/* Decorative floating orbs behind glass to make blur visible */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 -left-10 h-44 w-44 rounded-full bg-white/30 blur-xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 right-8 h-36 w-36 rounded-full bg-emerald-300/40 blur-lg"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-300/35"
              />

              {/* Glass Card Preview */}
              <div
                ref={cardRef}
                className={`relative z-10 w-full max-w-md p-6 sm:p-8 transition-all duration-150 ${
                  isDarkTint ? 'text-slate-100' : 'text-white'
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-widest opacity-80">
                  Live Preview
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
                  Glassmorphism Card
                </h2>
                <p className="mt-2 text-sm opacity-90 leading-relaxed">
                  Adjust blur, transparency, border radius, shadow, and gradient colors to craft your frosted glass UI component.
                </p>
                <div className="mt-5 flex items-center gap-3 text-xs font-semibold tabular-nums opacity-90">
                  <span>Blur: {blur}px</span>
                  <span>·</span>
                  <span>Alpha: {computed.alpha}</span>
                  <span>·</span>
                  <span>Radius: {borderRadius}px</span>
                </div>
              </div>
            </div>

            {/* Auto-Generated CSS Code Box */}
            <div className="rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D] px-4 py-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  Generated CSS Code
                </h2>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center rounded-lg bg-[var(--primary-color)] hover:opacity-90 px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity cursor-pointer"
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <pre className="overflow-x-auto bg-slate-950 p-4 font-mono text-xs sm:text-[13px] leading-6 text-emerald-300">
                <code>{cssCode}</code>
              </pre>
            </div>
          </div>

          {/* Right: Controls Panel */}
          <aside className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Customize Glass &amp; Gradient
              </h2>

              {/* Blur */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <label htmlFor="cg-blur">Blur</label>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{blur}px</span>
                </div>
                <input
                  id="cg-blur"
                  type="range"
                  min={0}
                  max={40}
                  value={blur}
                  onChange={(e) => {
                    setActivePreset('');
                    setBlur(Number(e.target.value));
                  }}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Transparency */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <label htmlFor="cg-alpha">Transparency (Opacity)</label>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{computed.alpha}</span>
                </div>
                <input
                  id="cg-alpha"
                  type="range"
                  min={0}
                  max={90}
                  value={transparency}
                  onChange={(e) => {
                    setActivePreset('');
                    setTransparency(Number(e.target.value));
                  }}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Border Radius */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <label htmlFor="cg-radius">Border Radius</label>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{borderRadius}px</span>
                </div>
                <input
                  id="cg-radius"
                  type="range"
                  min={0}
                  max={48}
                  value={borderRadius}
                  onChange={(e) => {
                    setActivePreset('');
                    setBorderRadius(Number(e.target.value));
                  }}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Shadow */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <label htmlFor="cg-shadow">Shadow Intensity</label>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{shadow}%</span>
                </div>
                <input
                  id="cg-shadow"
                  type="range"
                  min={0}
                  max={80}
                  value={shadow}
                  onChange={(e) => {
                    setActivePreset('');
                    setShadow(Number(e.target.value));
                  }}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Border Opacity */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <label htmlFor="cg-border">Border Rim Opacity</label>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{computed.borderAlpha}</span>
                </div>
                <input
                  id="cg-border"
                  type="range"
                  min={0}
                  max={100}
                  value={borderOpacity}
                  onChange={(e) => {
                    setActivePreset('');
                    setBorderOpacity(Number(e.target.value));
                  }}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Colors */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#1B263B]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Glass Tint &amp; Gradient Colors
                </h3>

                <div className="grid grid-cols-3 gap-3">
                  <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <span className="block">Glass Tint</span>
                    <input
                      type="color"
                      value={tintHex}
                      onChange={(e) => {
                        setActivePreset('');
                        setTintHex(e.target.value);
                      }}
                      className="h-10 w-full cursor-pointer rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent p-1"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <span className="block">Color 1</span>
                    <input
                      type="color"
                      value={gradStart}
                      onChange={(e) => {
                        setActivePreset('');
                        setGradStart(e.target.value);
                      }}
                      className="h-10 w-full cursor-pointer rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent p-1"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <span className="block">Color 2</span>
                    <input
                      type="color"
                      value={gradEnd}
                      onChange={(e) => {
                        setActivePreset('');
                        setGradEnd(e.target.value);
                      }}
                      className="h-10 w-full cursor-pointer rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent p-1"
                    />
                  </label>
                </div>

                {/* Gradient Angle */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <label htmlFor="cg-angle">Gradient Angle</label>
                    <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{gradAngle}°</span>
                  </div>
                  <input
                    id="cg-angle"
                    type="range"
                    min={0}
                    max={360}
                    value={gradAngle}
                    onChange={(e) => {
                      setActivePreset('');
                      setGradAngle(Number(e.target.value));
                    }}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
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
