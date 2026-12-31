import { Download, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { triggerBlobDownload } from '../../../utils/format';
import { canvasToBlob } from '../../../utils/imageUtils';

const URDU_FONT_STACK =
  '"Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", "Noto Naskh Arabic", "Urdu Typesetting", "Segoe UI", Tahoma, Arial, sans-serif';

interface CoupletSample {
  id: string;
  poet: string;
  text: string;
}

const POETRY_SAMPLES: CoupletSample[] = [
  {
    id: 'iqbal-khudi',
    poet: 'علامہ اقبال',
    text: 'خودی کو کر بلند اتنا کہ ہر تقدیر سے پہلے\nخدا بندے سے خود پوچھے بتا تیری رضا کیا ہے',
  },
  {
    id: 'ghalib-khwahishein',
    poet: 'مرزا غالب',
    text: 'ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے\nبہت نکلے مرے ارمان لیکن پھر بھی کم نکلے',
  },
  {
    id: 'mir-hasti',
    poet: 'میر تقی میر',
    text: 'ہستی اپنی حباب کی سی ہے\nیہ نمائش سراب کی سی ہے',
  },
  {
    id: 'iqbal-sitaron',
    poet: 'علامہ اقبال',
    text: 'ستاروں سے آگے جہاں اور بھی ہیں\nابھی عشق کے امتحاں اور بھی ہیں',
  },
];

interface BgPreset {
  id: string;
  label: string;
  kind: 'solid' | 'gradient';
  colors: string[];
  defaultText: string;
}

const BG_PRESETS: BgPreset[] = [
  { id: 'emerald-night', label: 'Emerald Night', kind: 'gradient', colors: ['#052e23', '#0a1929'], defaultText: '#f8fafc' },
  { id: 'royal-dusk', label: 'Royal Dusk', kind: 'gradient', colors: ['#1e1b4b', '#0f172a'], defaultText: '#fef3c7' },
  { id: 'rose-velvet', label: 'Rose Velvet', kind: 'gradient', colors: ['#4c0519', '#1e1b2e'], defaultText: '#fff1f2' },
  { id: 'sunset-amber', label: 'Sunset Gold', kind: 'gradient', colors: ['#451a03', '#1c1917'], defaultText: '#fde68a' },
  { id: 'teal-horizon', label: 'Teal Horizon', kind: 'gradient', colors: ['#134e4a', '#0c4a6e'], defaultText: '#f0fdfa' },
  { id: 'ivory-parchment', label: 'Parchment', kind: 'gradient', colors: ['#fefce8', '#f5f0e1'], defaultText: '#1c1917' },
  { id: 'solid-midnight', label: 'Midnight', kind: 'solid', colors: ['#0b1120'], defaultText: '#f8fafc' },
  { id: 'solid-charcoal', label: 'Charcoal', kind: 'solid', colors: ['#1f2937'], defaultText: '#e5e7eb' },
  { id: 'solid-forest', label: 'Deep Green', kind: 'solid', colors: ['#064e3b'], defaultText: '#ecfdf5' },
  { id: 'solid-paper', label: 'Warm White', kind: 'solid', colors: ['#f8fafc'], defaultText: '#0f172a' },
];

type PatternId = 'none' | 'dots' | 'grid' | 'diagonal' | 'frame' | 'stars';
type TextAlignMode = 'right' | 'center' | 'left';
type ExportSize = 'post' | 'story';

const PATTERN_OPTIONS: { id: PatternId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'frame', label: 'Frame' },
  { id: 'dots', label: 'Dots' },
  { id: 'grid', label: 'Grid' },
  { id: 'diagonal', label: 'Lines' },
  { id: 'stars', label: 'Stars' },
];

const TEXT_SWATCHES = ['#f8fafc', '#fde68a', '#6ee7b7', '#fda4af', '#0f172a'];

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

function drawPattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pattern: PatternId,
  onLightBg: boolean,
) {
  if (pattern === 'none') return;
  ctx.save();
  const stroke = onLightBg ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.08)';
  const accent = onLightBg ? 'rgba(15, 23, 42, 0.16)' : 'rgba(253, 230, 138, 0.28)';

  if (pattern === 'dots') {
    ctx.fillStyle = stroke;
    const step = 48;
    for (let y = 24; y < h; y += step) {
      for (let x = 24; x < w; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'grid') {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    const step = 72;
    ctx.beginPath();
    for (let x = 0; x <= w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y <= h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  } else if (pattern === 'diagonal') {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    const step = 56;
    ctx.beginPath();
    for (let i = -h; i < w + h; i += step) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i - h * 0.65, h);
    }
    ctx.stroke();
  } else if (pattern === 'frame') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    const pad = 54;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.lineWidth = 1.5;
    const inner = 72;
    ctx.strokeRect(inner, inner, w - inner * 2, h - inner * 2);
    // Corner diamonds
    const corners = [
      [pad, pad],
      [w - pad, pad],
      [pad, h - pad],
      [w - pad, h - pad],
    ];
    ctx.fillStyle = accent;
    for (const [cx, cy] of corners) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }
  } else if (pattern === 'stars') {
    // Deterministic gentle starfield (no flickering between edits)
    ctx.fillStyle = onLightBg ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.16)';
    for (let i = 0; i < 64; i++) {
      const x = ((i * 197 + 43) % 1000) / 1000 * w;
      const y = ((i * 353 + 97) % 1000) / 1000 * h;
      const r = (i % 3) + 1.4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function wrapUrduLines(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  maxWidth: number,
): string[] {
  const paragraphs = rawText.split(/\r?\n/);
  const result: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        result.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

export function UrduPoetryPostMakerTool() {
  const [poetry, setPoetry] = useState(POETRY_SAMPLES[0].text);
  const [watermark, setWatermark] = useState(`— ${POETRY_SAMPLES[0].poet}`);
  const [bgId, setBgId] = useState(BG_PRESETS[0].id);
  const [pattern, setPattern] = useState<PatternId>('frame');
  const [textColor, setTextColor] = useState(BG_PRESETS[0].defaultText);
  const [fontSize, setFontSize] = useState(56);
  const [lineSpacing, setLineSpacing] = useState(2.1);
  const [align, setAlign] = useState<TextAlignMode>('center');
  const [previewSize, setPreviewSize] = useState<ExportSize>('post');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bg = BG_PRESETS.find((b) => b.id === bgId) ?? BG_PRESETS[0];

  const drawToCanvas = useCallback(
    (canvas: HTMLCanvasElement, sizeMode: ExportSize) => {
      const w = 1080;
      const h = sizeMode === 'story' ? 1920 : 1080;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background (solid or gradient)
      if (bg.kind === 'gradient' && bg.colors.length >= 2) {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, bg.colors[0]);
        grad.addColorStop(1, bg.colors[1]);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = bg.colors[0];
      }
      ctx.fillRect(0, 0, w, h);

      const onLight = isLightHex(bg.colors[0]);
      drawPattern(ctx, w, h, pattern, onLight);

      // Subtle vignette for dark gradients
      if (!onLight) {
        const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.32)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
      }

      // RTL Urdu text setup (system fonts only, zero webfont downloads)
      ctx.save();
      ctx.direction = 'rtl';
      ctx.fillStyle = textColor;
      ctx.textBaseline = 'middle';
      ctx.textAlign = align;

      const padX = 128;
      const maxWidth = w - padX * 2;
      ctx.font = `600 ${fontSize}px ${URDU_FONT_STACK}`;

      const contentText = poetry.trim() || 'اپنا شعر یا تحریر یہاں لکھیں';
      const lines = wrapUrduLines(ctx, contentText, maxWidth);
      const lineHeight = fontSize * lineSpacing;
      const totalHeight = lines.length * lineHeight;
      const centerOffset = watermark.trim() ? -42 : 0;
      const startY = h / 2 - totalHeight / 2 + lineHeight / 2 + centerOffset;
      const anchorX = align === 'center' ? w / 2 : align === 'right' ? w - padX : padX;

      if (!onLight) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 3;
      }

      lines.forEach((line, idx) => {
        if (line) {
          ctx.fillText(line, anchorX, startY + idx * lineHeight);
        }
      });

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // Optional bottom divider + watermark / poet line
      const wm = watermark.trim();
      if (wm) {
        const divY = sizeMode === 'story' ? h - 220 : h - 165;
        ctx.strokeStyle = onLight ? 'rgba(15, 23, 42, 0.25)' : 'rgba(255, 255, 255, 0.30)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 - 70, divY - 42);
        ctx.lineTo(w / 2 + 70, divY - 42);
        ctx.stroke();

        ctx.direction = /[\u0600-\u06FF]/.test(wm) ? 'rtl' : 'ltr';
        ctx.textAlign = 'center';
        ctx.font = `500 32px ${URDU_FONT_STACK}`;
        ctx.globalAlpha = 0.85;
        ctx.fillText(wm, w / 2, divY);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    },
    [poetry, watermark, bg, pattern, textColor, fontSize, lineSpacing, align],
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (c) drawToCanvas(c, previewSize);
  }, [drawToCanvas, previewSize]);

  const handleExport = async (sizeMode: ExportSize) => {
    const offscreen = document.createElement('canvas');
    drawToCanvas(offscreen, sizeMode);
    const blob = await canvasToBlob(offscreen, 'image/png');
    const dims = sizeMode === 'story' ? '1080x1920' : '1080x1080';
    triggerBlobDownload(blob, `smarttools-urdu-poetry-${dims}.png`);
  };

  const handlePickPreset = (preset: BgPreset) => {
    setBgId(preset.id);
    setTextColor(preset.defaultText);
  };

  const handlePickSample = (sample: CoupletSample) => {
    setPoetry(sample.text);
    setWatermark(`— ${sample.poet}`);
  };

  return (
    <div className="space-y-6">
      {/* One-tap public domain classical couplets */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Classical Urdu Couplets (One-Tap Samples)
          </span>
          <button
            type="button"
            onClick={() => { setPoetry(''); setWatermark(''); }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Write your own
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {POETRY_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              lang="ur"
              dir="rtl"
              onClick={() => handlePickSample(sample)}
              className="rounded-lg border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] px-3 py-1.5 text-xs sm:text-sm text-slate-800 dark:text-slate-100 hover:border-emerald-500/70 transition-colors cursor-pointer"
            >
              {sample.poet}: {sample.text.split('\n')[0].slice(0, 22)}…
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-3 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Urdu Poetry / Text (2–6 lines)
            </span>
            <textarea
              lang="ur"
              dir="rtl"
              rows={4}
              value={poetry}
              onChange={(e) => setPoetry(e.target.value)}
              placeholder="اپنا شعر یا اردو تحریر یہاں لکھیں یا پیسٹ کریں..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] p-3.5 text-right text-base sm:text-lg leading-loose text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none font-['Noto_Naskh_Arabic','Urdu_Typesetting','Segoe_UI',Tahoma,Arial,sans-serif]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Optional Bottom Name / Watermark Line
            </span>
            <input
              type="text"
              dir="auto"
              value={watermark}
              onChange={(e) => setWatermark(e.target.value)}
              placeholder="e.g. — @yourpage or — علامہ اقبال"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </label>

          {/* Background Swatches */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Background (Solid &amp; Gradient Presets)
            </span>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {BG_PRESETS.map((preset) => {
                const active = preset.id === bgId;
                const styleBg =
                  preset.kind === 'gradient'
                    ? `linear-gradient(135deg, ${preset.colors[0]}, ${preset.colors[1]})`
                    : preset.colors[0];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.label}
                    aria-label={`Background: ${preset.label}`}
                    onClick={() => handlePickPreset(preset)}
                    style={{ background: styleBg }}
                    className={`h-9 rounded-lg border-2 cursor-pointer transition-transform ${
                      active ? 'border-emerald-500 scale-105 ring-2 ring-emerald-500/30' : 'border-slate-300 dark:border-slate-600'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Subtle Preset Patterns */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Subtle Pattern Overlay
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PATTERN_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPattern(p.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    pattern === p.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-[#1B263B] text-slate-700 dark:text-slate-200 hover:border-blue-500/60'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Text Color + Alignment */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">Text Color</span>
              <div className="flex items-center gap-2">
                {TEXT_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Text color ${c}`}
                    onClick={() => setTextColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-7 w-7 rounded-full border-2 cursor-pointer ${
                      textColor.toLowerCase() === c ? 'border-emerald-500 scale-110' : 'border-slate-300 dark:border-slate-600'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  aria-label="Custom text color"
                  className="h-7 w-9 rounded border border-slate-300 dark:border-slate-600 bg-transparent cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">Alignment</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['right', 'center', 'left'] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAlign(a)}
                    className={`h-9 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                      align === a
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-[#1B263B] text-slate-700 dark:text-slate-200 hover:border-blue-500/60'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Font Size: {fontSize}px
              <input
                type="range"
                min={36}
                max={92}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Line Spacing: {lineSpacing.toFixed(1)}×
              <input
                type="range"
                min={1.4}
                max={2.8}
                step={0.1}
                value={lineSpacing}
                onChange={(e) => setLineSpacing(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </label>
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleExport('post')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download Post PNG (1080×1080)
            </button>
            <button
              type="button"
              onClick={() => void handleExport('story')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download Story PNG (1080×1920)
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Rendered 100% locally using your device’s system Urdu/Arabic fonts — zero webfont downloads and zero uploads.
          </p>
        </div>

        {/* Live Canvas Preview Column */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Live Preview</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewSize('post')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  previewSize === 'post'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 dark:border-[#1B263B] text-slate-600 dark:text-slate-300'
                }`}
              >
                Post 1:1
              </button>
              <button
                type="button"
                onClick={() => setPreviewSize('story')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  previewSize === 'story'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 dark:border-[#1B263B] text-slate-600 dark:text-slate-300'
                }`}
              >
                Story 9:16
              </button>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-100 dark:bg-[#080d16] p-2.5 flex justify-center">
            <canvas
              ref={canvasRef}
              dir="rtl"
              className={`rounded-lg shadow-md ${
                previewSize === 'story' ? 'max-h-[480px] w-auto' : 'w-full max-w-[380px] h-auto'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
