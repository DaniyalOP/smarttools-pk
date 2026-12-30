import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CopyButton } from '../../ui/CopyButton';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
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
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(255 * f(0), 255 * f(8), 255 * f(4));
}

function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k === 1) return [0, 0, 0, 100];
  return [
    Math.round(((1 - rn - k) / (1 - k)) * 100),
    Math.round(((1 - gn - k) / (1 - k)) * 100),
    Math.round(((1 - bn - k) / (1 - k)) * 100),
    Math.round(k * 100),
  ];
}

function luminance([r, g, b]: [number, number, number]): number {
  const a = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

// 1. Converters & Color Picker
function ColorConvertPickerTool({ slug }: { slug: string }) {
  const [hex, setHex] = useState('#3B82F6');
  const rgb = hexToRgb(hex) || [59, 130, 246];
  const [r, g, b] = rgb;
  const [h, s, l] = rgbToHsl(r, g, b);
  const [c, m, y, k] = rgbToCmyk(r, g, b);

  const hexStr = rgbToHex(r, g, b);
  const rgbStr = `rgb(${r}, ${g}, ${b})`;
  const hslStr = `hsl(${h}, ${s}%, ${l}%)`;
  const cmykStr = `cmyk(${c}%, ${m}%, ${y}%, ${k}%)`;

  const shades = Array.from({ length: 9 }, (_, i) => hslToHex(h, s, 95 - i * 10));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2 items-start">
        <div className="space-y-4">
          <div className="h-32 rounded-xl border border-black/10" style={{ backgroundColor: hexStr }} />
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={hexStr}
              onChange={(e) => setHex(e.target.value.toUpperCase())}
              aria-label="Visual color picker"
              className="h-11 w-16 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent cursor-pointer"
            />
            <input
              type="text"
              value={hex}
              onChange={(e) => setHex(e.target.value)}
              placeholder="#3B82F6"
              className={inputCls}
            />
          </div>

          {slug === 'rgb-to-hex' && (
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'R', val: r, set: (v: number) => setHex(rgbToHex(v, g, b)) },
                { label: 'G', val: g, set: (v: number) => setHex(rgbToHex(r, v, b)) },
                { label: 'B', val: b, set: (v: number) => setHex(rgbToHex(r, g, v)) },
              ].map((ch) => (
                <label key={ch.label} className="space-y-1 text-xs text-slate-500">
                  {ch.label} (0–255)
                  <input type="number" min={0} max={255} value={ch.val} onChange={(e) => ch.set(Number(e.target.value))} className={inputCls} />
                </label>
              ))}
            </div>
          )}
        </div>

        <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
          {[
            { label: 'HEX', val: hexStr },
            { label: 'RGB', val: rgbStr },
            { label: 'RGBA', val: `rgba(${r}, ${g}, ${b}, 1)` },
            { label: 'HSL', val: hslStr },
            { label: 'CMYK', val: cmykStr },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">{row.label}</dt>
                <dd className="font-mono font-medium text-slate-900 dark:text-white">{row.val}</dd>
              </div>
              <CopyButton value={row.val} size="xs" />
            </div>
          ))}
        </dl>
      </div>

      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">Tint & Shade Scale (click to select)</p>
        <div className="grid grid-cols-9 gap-1.5">
          {shades.map((sh) => (
            <button
              key={sh}
              type="button"
              onClick={() => setHex(sh)}
              title={sh}
              className="group space-y-1 cursor-pointer"
            >
              <div className="h-12 rounded-md border border-black/10 transition-transform group-hover:scale-105" style={{ backgroundColor: sh }} />
              <span className="block text-[10px] font-mono text-slate-500 truncate">{sh}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// 2. Gradient Generator
function GradientTool() {
  const [type, setType] = useState<'linear' | 'radial' | 'conic'>('linear');
  const [angle, setAngle] = useState(135);
  const [stops, setStops] = useState([
    { color: '#2563EB', pos: 0 },
    { color: '#7C3AED', pos: 100 },
  ]);

  const cssValue = useMemo(() => {
    const stopStr = [...stops]
      .sort((a, b) => a.pos - b.pos)
      .map((s) => `${s.color} ${s.pos}%`)
      .join(', ');
    if (type === 'radial') return `radial-gradient(circle, ${stopStr})`;
    if (type === 'conic') return `conic-gradient(from ${angle}deg, ${stopStr})`;
    return `linear-gradient(${angle}deg, ${stopStr})`;
  }, [type, angle, stops]);

  const cssRule = `background: ${cssValue};`;

  return (
    <div className="space-y-6">
      <div className="h-52 rounded-2xl border border-slate-200 dark:border-[#1B263B]" style={{ background: cssValue }} />

      <div className="flex flex-wrap items-center gap-3">
        {(['linear', 'radial', 'conic'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setType(t)} className={type === t ? btnPrimary : btnSecondary}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
        {type !== 'radial' && (
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 ml-2">
            Angle: <span className="font-mono font-semibold tabular-nums">{angle}°</span>
            <input type="range" min={0} max={360} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="accent-blue-600" />
          </label>
        )}
      </div>

      <div className="space-y-2.5">
        {stops.map((st, idx) => (
          <div key={idx} className="flex flex-wrap items-center gap-3">
            <input
              type="color"
              value={st.color}
              onChange={(e) => setStops((prev) => prev.map((x, i) => (i === idx ? { ...x, color: e.target.value.toUpperCase() } : x)))}
              className="h-10 w-12 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent cursor-pointer"
            />
            <input
              type="text"
              value={st.color}
              onChange={(e) => setStops((prev) => prev.map((x, i) => (i === idx ? { ...x, color: e.target.value } : x)))}
              className={`${inputCls} w-28`}
            />
            <label className="flex items-center gap-2 text-xs text-slate-500 flex-1 min-w-[160px]">
              <input
                type="range"
                min={0}
                max={100}
                value={st.pos}
                onChange={(e) => setStops((prev) => prev.map((x, i) => (i === idx ? { ...x, pos: Number(e.target.value) } : x)))}
                className="flex-1 accent-blue-600"
              />
              <span className="font-mono w-10 tabular-nums">{st.pos}%</span>
            </label>
            {stops.length > 2 && (
              <button type="button" onClick={() => setStops((prev) => prev.filter((_, i) => i !== idx))} aria-label="Remove color stop" className="p-2 text-slate-400 hover:text-red-500 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        {stops.length < 5 && (
          <button type="button" onClick={() => setStops((prev) => [...prev, { color: '#06B6D4', pos: 50 }])} className={btnSecondary}>
            <Plus className="w-3.5 h-3.5" /> Add Color Stop
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4">
        <code className="font-mono text-xs text-slate-800 dark:text-slate-200 break-all">{cssRule}</code>
        <CopyButton value={cssRule} label="Copy CSS" size="xs" />
      </div>
    </div>
  );
}

// 3. Color Palette Generator
function PaletteTool() {
  const [base, setBase] = useState('#3B82F6');
  const [harmony, setHarmony] = useState<'complementary' | 'analogous' | 'triadic' | 'mono'>('analogous');

  const palette = useMemo(() => {
    const rgb = hexToRgb(base) || [59, 130, 246];
    const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    if (harmony === 'complementary') {
      return [hslToHex(h, s, l), hslToHex(h, Math.max(20, s - 20), Math.min(85, l + 18)), hslToHex(h + 180, s, l), hslToHex(h + 180, s, Math.max(20, l - 18)), hslToHex(h + 180, Math.max(20, s - 25), Math.min(88, l + 22))];
    }
    if (harmony === 'triadic') {
      return [hslToHex(h, s, l), hslToHex(h, s, Math.min(82, l + 18)), hslToHex(h + 120, s, l), hslToHex(h + 240, s, l), hslToHex(h + 240, s, Math.max(20, l - 18))];
    }
    if (harmony === 'mono') {
      return [22, 36, 50, 66, 82].map((lv) => hslToHex(h, s, lv));
    }
    return [-40, -20, 0, 20, 40].map((dh) => hslToHex(h + dh, s, l));
  }, [base, harmony]);

  const randomize = () => {
    const h = Math.floor(Math.random() * 360);
    setBase(hslToHex(h, 72, 54));
  };

  const cssVars = palette.map((c, i) => `  --color-${i + 1}: ${c};`).join('\n');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <input type="color" value={hexToRgb(base) ? base : '#3B82F6'} onChange={(e) => setBase(e.target.value.toUpperCase())} className="h-10 w-12 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent cursor-pointer" />
        <select value={harmony} onChange={(e) => setHarmony(e.target.value as typeof harmony)} className={`${inputCls} w-44`}>
          <option value="analogous">Analogous</option>
          <option value="complementary">Complementary</option>
          <option value="triadic">Triadic</option>
          <option value="mono">Monochromatic</option>
        </select>
        <button type="button" onClick={randomize} className={btnPrimary}><RefreshCw className="w-3.5 h-3.5" /> Randomize</button>
      </div>

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
        {palette.map((c) => (
          <div key={c} className="space-y-2">
            <div className="h-28 rounded-xl border border-black/10" style={{ backgroundColor: c }} />
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-medium text-slate-900 dark:text-white">{c}</span>
              <CopyButton value={c} size="xs" label="Copy" />
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">CSS Variables</span>
          <CopyButton value={`:root {\n${cssVars}\n}`} size="xs" />
        </div>
        <pre className="font-mono text-xs text-slate-800 dark:text-slate-200">{`:root {\n${cssVars}\n}`}</pre>
      </div>
    </div>
  );
}

// 4. WCAG Contrast Checker
function ContrastCheckerTool() {
  const [fg, setFg] = useState('#F8FAFC');
  const [bg, setBg] = useState('#0F172A');

  const ratio = useMemo(() => {
    const f = hexToRgb(fg);
    const b = hexToRgb(bg);
    if (!f || !b) return 1;
    const l1 = luminance(f);
    const l2 = luminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }, [fg, bg]);

  const checks = [
    { label: 'WCAG AA Normal Text', need: 4.5, pass: ratio >= 4.5 },
    { label: 'WCAG AAA Normal Text', need: 7, pass: ratio >= 7 },
    { label: 'WCAG AA Large Text (18pt+)', need: 3, pass: ratio >= 3 },
    { label: 'WCAG AAA Large Text', need: 4.5, pass: ratio >= 4.5 },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          Text (Foreground)
          <div className="flex gap-2">
            <input type="color" value={hexToRgb(fg) ? fg : '#FFFFFF'} onChange={(e) => setFg(e.target.value.toUpperCase())} className="h-10 w-12 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent cursor-pointer" />
            <input type="text" value={fg} onChange={(e) => setFg(e.target.value)} className={inputCls} />
          </div>
        </label>
        <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          Background
          <div className="flex gap-2">
            <input type="color" value={hexToRgb(bg) ? bg : '#0F172A'} onChange={(e) => setBg(e.target.value.toUpperCase())} className="h-10 w-12 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-transparent cursor-pointer" />
            <input type="text" value={bg} onChange={(e) => setBg(e.target.value)} className={inputCls} />
          </div>
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] p-6 space-y-2" style={{ backgroundColor: bg, color: fg }}>
        <p className="text-2xl font-bold">Contrast Ratio: <span className="font-mono tabular-nums">{ratio.toFixed(2)}:1</span></p>
        <p className="text-sm">Sample body paragraph text rendered with your selected foreground and background colors for readability testing.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {checks.map((c) => (
          <div key={c.label} className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] px-4 py-3 text-sm">
            <span className="text-slate-700 dark:text-slate-200">{c.label} (≥ {c.need}:1)</span>
            <span className={`font-semibold text-xs ${c.pass ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
              {c.pass ? 'PASS' : 'FAIL'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ColorToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'gradient-generator':
    case 'css-gradient-generator':
      return <GradientTool />;
    case 'color-palette-generator':
      return <PaletteTool />;
    case 'contrast-checker':
      return <ContrastCheckerTool />;
    default:
      return <ColorConvertPickerTool slug={slug} />;
  }
}
