import { Calculator, Download, Languages, Maximize2, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { triggerBlobDownload } from '../../../utils/format';
import { StatusBanner } from '../../ui/StatusBanner';

export type LandUnitId = 'marla' | 'kanal' | 'acre' | 'sqft' | 'sqm' | 'hectare';
export type PriceUnitId = 'marla' | 'kanal' | 'acre';

export interface LandUnitDef {
  id: LandUnitId;
  nameEn: string;
  nameUr: string;
  shortEn: string;
  sqFtFactor: number; // Exact square feet per 1 unit (Pakistani Standard: 1 Marla = 225 sq ft)
  noteEn: string;
  noteUr: string;
}

export const SQFT_PER_MARLA = 225;
export const MARLA_PER_KANAL = 20;
export const KANAL_PER_ACRE = 8;
export const MARLA_PER_ACRE = KANAL_PER_ACRE * MARLA_PER_KANAL; // 160
export const SQFT_PER_KANAL = SQFT_PER_MARLA * MARLA_PER_KANAL; // 4,500
export const SQFT_PER_ACRE = SQFT_PER_KANAL * KANAL_PER_ACRE; // 36,000
export const SQFT_PER_SQM = 1 / 0.09290304; // 10.7639104167...
export const ACRES_PER_HECTARE = 2.471;
export const SQFT_PER_HECTARE = SQFT_PER_ACRE * ACRES_PER_HECTARE; // 88,956

export const LAND_UNITS: LandUnitDef[] = [
  {
    id: 'marla',
    nameEn: 'Marla',
    nameUr: 'مرلہ',
    shortEn: 'Marla',
    sqFtFactor: SQFT_PER_MARLA,
    noteEn: '225 sq ft (Pakistani Standard)',
    noteUr: '225 مربع فٹ (پاکستانی معیار)',
  },
  {
    id: 'kanal',
    nameEn: 'Kanal',
    nameUr: 'کنال',
    shortEn: 'Kanal',
    sqFtFactor: SQFT_PER_KANAL,
    noteEn: '20 Marla · 4,500 sq ft',
    noteUr: '20 مرلے · 4,500 مربع فٹ',
  },
  {
    id: 'acre',
    nameEn: 'Acre',
    nameUr: 'ایکڑ / قلعہ',
    shortEn: 'Acre',
    sqFtFactor: SQFT_PER_ACRE,
    noteEn: '8 Kanal · 160 Marla · 36,000 sq ft',
    noteUr: '8 کنال · 160 مرلے · 36,000 مربع فٹ',
  },
  {
    id: 'sqft',
    nameEn: 'Square Feet',
    nameUr: 'مربع فٹ',
    shortEn: 'sq ft',
    sqFtFactor: 1,
    noteEn: 'Base measurement unit',
    noteUr: 'بنیادی پیمائش یونٹ',
  },
  {
    id: 'sqm',
    nameEn: 'Square Meters',
    nameUr: 'مربع میٹر',
    shortEn: 'sq m',
    sqFtFactor: SQFT_PER_SQM,
    noteEn: '1 sq m ≈ 10.764 sq ft',
    noteUr: '1 مربع میٹر ≈ 10.764 مربع فٹ',
  },
  {
    id: 'hectare',
    nameEn: 'Hectare',
    nameUr: 'ہیکٹر',
    shortEn: 'ha',
    sqFtFactor: SQFT_PER_HECTARE,
    noteEn: '2.471 Acres · 88,956 sq ft',
    noteUr: '2.471 ایکڑ · 88,956 مربع فٹ',
  },
];

export interface LandAreaResult {
  inputValue: number;
  inputUnit: LandUnitDef;
  totalSqFt: number;
  values: Record<LandUnitId, number>;
  breakdown: {
    acres: number;
    kanals: number;
    marlas: number;
  };
}

export function calculateLandArea(inputVal: number, unitId: LandUnitId): LandAreaResult {
  const inputValue = Math.max(0, Number.isFinite(inputVal) ? inputVal : 0);
  const inputUnit = LAND_UNITS.find((u) => u.id === unitId) ?? LAND_UNITS[0];
  const totalSqFt = inputValue * inputUnit.sqFtFactor;

  const values: Record<LandUnitId, number> = {
    marla: totalSqFt / SQFT_PER_MARLA,
    kanal: totalSqFt / SQFT_PER_KANAL,
    acre: totalSqFt / SQFT_PER_ACRE,
    sqft: totalSqFt,
    sqm: totalSqFt / SQFT_PER_SQM,
    hectare: totalSqFt / SQFT_PER_HECTARE,
  };

  // Classic Pakistani Acre / Kanal / Marla breakdown
  const totalMarlas = values.marla;
  const acres = Math.floor(totalMarlas / MARLA_PER_ACRE + 1e-9);
  const remainingAfterAcres = Math.max(0, totalMarlas - acres * MARLA_PER_ACRE);
  const kanals = Math.floor(remainingAfterAcres / MARLA_PER_KANAL + 1e-9);
  const marlas = Math.max(0, remainingAfterAcres - kanals * MARLA_PER_KANAL);

  return {
    inputValue,
    inputUnit,
    totalSqFt,
    values,
    breakdown: { acres, kanals, marlas },
  };
}

const URDU_FONT_FAMILY =
  "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif";

const QUICK_PRESETS: { value: number; unit: LandUnitId; labelEn: string; labelUr: string }[] = [
  { value: 5, unit: 'marla', labelEn: '5 Marla', labelUr: '5 مرلہ' },
  { value: 10, unit: 'marla', labelEn: '10 Marla', labelUr: '10 مرلہ' },
  { value: 1, unit: 'kanal', labelEn: '1 Kanal', labelUr: '1 کنال' },
  { value: 1, unit: 'acre', labelEn: '1 Acre', labelUr: '1 ایکڑ' },
  { value: 5, unit: 'acre', labelEn: '5 Acres', labelUr: '5 ایکڑ' },
  { value: 1, unit: 'hectare', labelEn: '1 Hectare', labelUr: '1 ہیکٹر' },
];

function formatArea(num: number): string {
  if (!Number.isFinite(num) || num === 0) return '0';
  if (Math.abs(num) >= 1000) {
    return num.toLocaleString('en-PK', { maximumFractionDigits: 2 });
  }
  if (Math.abs(num) >= 1) {
    return num.toLocaleString('en-PK', { maximumFractionDigits: 3 });
  }
  return num.toLocaleString('en-PK', { maximumFractionDigits: 5 });
}

function formatPkr(val: number): string {
  return `PKR ${Math.round(val).toLocaleString('en-PK')}`;
}

function formatCroreLakh(value: number, isUr: boolean): string {
  if (value <= 0) return isUr ? '0 روپے' : 'PKR 0';
  if (value >= 10_000_000) {
    const cr = value / 10_000_000;
    const num = Number.isInteger(cr) ? String(cr) : cr.toFixed(2).replace(/\.?0+$/, '');
    return isUr ? `${num} کروڑ روپے` : `PKR ${num} Crore`;
  }
  if (value >= 100_000) {
    const lk = value / 100_000;
    const num = Number.isInteger(lk) ? String(lk) : lk.toFixed(2).replace(/\.?0+$/, '');
    return isUr ? `${num} لاکھ روپے` : `PKR ${num} Lakh`;
  }
  return formatPkr(value);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function generateLandAreaPdf(
  result: LandAreaResult,
  pricePerUnit: number,
  priceUnit: PriceUnitId,
  totalPrice: number,
  lang: 'en' | 'ur',
): Promise<void> {
  const isUr = lang === 'ur';
  const width = 1240;
  const height = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas for PDF generation.');

  const sansFont = isUr ? URDU_FONT_FAMILY : "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  const numFont = "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#059669');
  grad.addColorStop(1, '#0d9488');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, 16);

  const margin = 72;
  const contentWidth = width - margin * 2;
  const anchorX = isUr ? width - margin : margin;

  // Header
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#059669';
  ctx.font = `700 26px ${numFont}`;
  ctx.fillText('SmartTools PK', anchorX, 82);

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${isUr ? 36 : 33}px ${sansFont}`;
  ctx.fillText(
    isUr ? 'زرعی زمین رقبہ کیلکولیٹر پاکستان' : 'Agricultural Land Area Calculator Pakistan',
    anchorX,
    138,
  );

  ctx.fillStyle = '#475569';
  ctx.font = `400 20px ${sansFont}`;
  const dateStr = new Date().toLocaleDateString('en-PK', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  ctx.fillText(
    isUr
      ? `تاریخ رپورٹ: ${dateStr} — پاکستانی معیار (1 مرلہ = 225 مربع فٹ)`
      : `Generated on ${dateStr} — Pakistani Standard (1 Marla = 225 sq ft)`,
    anchorX,
    178,
  );

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, 206);
  ctx.lineTo(width - margin, 206);
  ctx.stroke();

  // Green Total Area Box
  const heroY = 236;
  const heroH = 192;
  roundRect(ctx, margin, heroY, contentWidth, heroH, 20);
  ctx.fillStyle = '#ecfdf5';
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#047857';
  ctx.font = `700 24px ${sansFont}`;
  ctx.fillText(
    isUr ? 'کل رقبہ (Total Land Area)' : 'Total Converted Land Area',
    isUr ? width - margin - 36 : margin + 36,
    heroY + 56,
  );

  const summaryText = isUr
    ? `${result.breakdown.acres} ایکڑ · ${result.breakdown.kanals} کنال · ${formatArea(result.breakdown.marlas)} مرلہ`
    : `${result.breakdown.acres} Acre · ${result.breakdown.kanals} Kanal · ${formatArea(result.breakdown.marlas)} Marla`;
  ctx.fillStyle = '#065f46';
  ctx.font = `800 44px ${sansFont}`;
  ctx.fillText(
    summaryText,
    isUr ? width - margin - 36 : margin + 36,
    heroY + 122,
  );

  ctx.direction = 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#047857';
  ctx.font = `600 20px ${numFont}`;
  ctx.fillText(
    `Input: ${formatArea(result.inputValue)} ${result.inputUnit.nameEn} = ${formatArea(result.totalSqFt)} sq ft`,
    isUr ? width - margin - 36 : margin + 36,
    heroY + 162,
  );

  // All 6 Units Conversion Table
  const tableTitleY = 486;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 27px ${sansFont}`;
  ctx.fillText(
    isUr ? 'تمام یونٹس میں مکمل نتیجہ' : 'Conversion Results in All Units',
    anchorX,
    tableTitleY,
  );

  const tableY = 516;
  const headerH = 54;
  const rowH = 74;
  const cw = [370, 386, 340]; // sum 1096
  const headers = isUr
    ? ['یونٹ (Unit)', 'معیاری حوالہ', 'رقبہ (Value)']
    : ['Unit (English / Urdu)', 'Standard Reference', 'Converted Value'];

  roundRect(ctx, margin, tableY, contentWidth, headerH, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 19px ${sansFont}`;
  if (isUr) {
    let cur = width - margin;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 2 ? 'left' : 'right';
      ctx.fillText(h, i === 2 ? cur - cw[i] + 20 : cur - 20, tableY + 34);
      cur -= cw[i];
    });
  } else {
    let cur = margin;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 2 ? 'right' : 'left';
      ctx.fillText(h, i === 2 ? cur + cw[i] - 20 : cur + 20, tableY + 34);
      cur += cw[i];
    });
  }

  LAND_UNITS.forEach((u, idx) => {
    const ry = tableY + headerH + idx * rowH;
    const isInput = u.id === result.inputUnit.id;
    ctx.fillStyle = isInput ? '#ecfdf5' : idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(margin, ry, contentWidth, rowH);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(margin, ry + rowH);
    ctx.lineTo(width - margin, ry + rowH);
    ctx.stroke();

    if (isUr) {
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 22px ${sansFont}`;
      ctx.fillText(`${u.nameUr} (${u.nameEn})`, width - margin - 20, ry + 45);
      ctx.fillStyle = '#475569';
      ctx.font = `400 18px ${sansFont}`;
      ctx.fillText(u.noteUr, width - margin - cw[0] - 20, ry + 45);
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = isInput ? '#065f46' : '#0f172a';
      ctx.font = `700 24px ${numFont}`;
      ctx.fillText(formatArea(result.values[u.id]), margin + 20, ry + 45);
    } else {
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 22px ${numFont}`;
      ctx.fillText(`${u.nameEn} (${u.nameUr})`, margin + 20, ry + 45);
      ctx.fillStyle = '#475569';
      ctx.font = `400 18px ${numFont}`;
      ctx.fillText(u.noteEn, margin + cw[0] + 20, ry + 45);
      ctx.textAlign = 'right';
      ctx.fillStyle = isInput ? '#065f46' : '#0f172a';
      ctx.font = `700 24px ${numFont}`;
      ctx.fillText(formatArea(result.values[u.id]), width - margin - 20, ry + 45);
    }
  });

  // Optional Land Price Box
  if (pricePerUnit > 0) {
    const priceY = 1068;
    roundRect(ctx, margin, priceY, contentWidth, 210, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.stroke();

    const priceUnitDef = LAND_UNITS.find((u) => u.id === priceUnit)!;
    ctx.direction = isUr ? 'rtl' : 'ltr';
    ctx.textAlign = isUr ? 'right' : 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 26px ${sansFont}`;
    ctx.fillText(
      isUr ? 'زمین کی قیمت کا اندازہ' : 'Estimated Land Value',
      isUr ? width - margin - 30 : margin + 30,
      priceY + 52,
    );

    ctx.fillStyle = '#475569';
    ctx.font = `500 20px ${sansFont}`;
    ctx.fillText(
      isUr
        ? `فی ${priceUnitDef.nameUr} قیمت: ${formatPkr(pricePerUnit)}`
        : `Rate per ${priceUnitDef.nameEn}: ${formatPkr(pricePerUnit)}`,
      isUr ? width - margin - 30 : margin + 30,
      priceY + 98,
    );

    ctx.direction = 'ltr';
    ctx.textAlign = isUr ? 'right' : 'left';
    ctx.fillStyle = '#065f46';
    ctx.font = `800 48px ${numFont}`;
    ctx.fillText(
      formatPkr(totalPrice),
      isUr ? width - margin - 30 : margin + 30,
      priceY + 162,
    );

    ctx.direction = isUr ? 'rtl' : 'ltr';
    ctx.textAlign = isUr ? 'left' : 'right';
    ctx.fillStyle = '#047857';
    ctx.font = `700 24px ${sansFont}`;
    ctx.fillText(
      formatCroreLakh(totalPrice, isUr),
      isUr ? margin + 30 : width - margin - 30,
      priceY + 158,
    );
  }

  // Disclaimer Box
  const noteY = 1360;
  roundRect(ctx, margin, noteY, contentWidth, 120, 14);
  ctx.fillStyle = '#fffbeb';
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#92400e';
  ctx.font = `700 20px ${sansFont}`;
  ctx.fillText(isUr ? 'نوٹ:' : 'Note:', isUr ? width - margin - 24 : margin + 24, noteY + 42);
  ctx.font = `400 18px ${sansFont}`;
  ctx.fillText(
    isUr
      ? 'یہ پیمائش پاکستانی معیار (1 مرلہ = 225 مربع فٹ، 1 کنال = 20 مرلے، 1 ایکڑ = 8 کنال، 1 ہیکٹر = 2.471 ایکڑ) کے مطابق ہے۔'
      : 'Calculations use Pakistani standard: 1 Marla = 225 sq ft, 1 Kanal = 20 Marla, 1 Acre = 8 Kanal (160 Marla), 1 Hectare = 2.471 Acres.',
    isUr ? width - margin - 24 : margin + 24,
    noteY + 84,
  );

  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 18px ${numFont}`;
  ctx.fillText('SmartTools PK — Free Online Land & Finance Tools | https://smarttools-pk-n1a7.vercel.app', width / 2, 1690);

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), 'image/png');
  });
  const pngBytes = new Uint8Array(await blob.arrayBuffer());

  // Lazy-load pdf-lib only when clicked
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const pngImage = await pdfDoc.embedPng(pngBytes);
  page.drawImage(pngImage, {
    x: 0,
    y: 0,
    width: 595.28,
    height: 841.89,
  });

  const pdfBytes = await pdfDoc.save();
  triggerBlobDownload(
    new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' }),
    `land-area-${result.inputValue}-${result.inputUnit.id}.pdf`,
  );
}

const inputCls =
  'h-12 w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-4 text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition';

export default function LandAreaCalculatorTool() {
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [valueInput, setValueInput] = useState<string>('1');
  const [unitId, setUnitId] = useState<LandUnitId>('acre');
  const [priceInput, setPriceInput] = useState<string>('');
  const [priceUnit, setPriceUnit] = useState<PriceUnitId>('acre');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const isUr = lang === 'ur';
  const inputVal = Math.max(0, parseFloat(valueInput) || 0);
  const result = useMemo(() => calculateLandArea(inputVal, unitId), [inputVal, unitId]);

  const pricePerUnit = Math.max(0, parseFloat(priceInput.replace(/,/g, '')) || 0);
  const priceStats = useMemo(() => {
    if (pricePerUnit <= 0 || result.totalSqFt <= 0) {
      return { totalPrice: 0, perMarla: 0, perKanal: 0, perAcre: 0 };
    }
    const perMarla =
      priceUnit === 'marla'
        ? pricePerUnit
        : priceUnit === 'kanal'
          ? pricePerUnit / MARLA_PER_KANAL
          : pricePerUnit / MARLA_PER_ACRE;
    return {
      totalPrice: result.values.marla * perMarla,
      perMarla,
      perKanal: perMarla * MARLA_PER_KANAL,
      perAcre: perMarla * MARLA_PER_ACRE,
    };
  }, [pricePerUnit, priceUnit, result]);

  const handleReset = () => {
    setValueInput('');
    setUnitId('acre');
    setPriceInput('');
    setPriceUnit('acre');
    setPdfError(null);
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    setPdfError(null);
    try {
      await generateLandAreaPdf(result, pricePerUnit, priceUnit, priceStats.totalPrice, lang);
    } catch (e) {
      setPdfError(
        e instanceof Error
          ? e.message
          : isUr
            ? 'PDF بنانے میں مسئلہ پیش آیا۔ دوبارہ کوشش کریں۔'
            : 'Could not generate PDF. Please try again.',
      );
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div
      lang={isUr ? 'ur' : 'en'}
      dir={isUr ? 'rtl' : 'ltr'}
      style={isUr ? { fontFamily: URDU_FONT_FAMILY } : undefined}
      className="space-y-6"
    >
      {/* Toolbar: Language Toggle + Reset + PDF Download */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D] p-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'en' ? 'ur' : 'en'))}
            aria-label={isUr ? 'Switch language to English' : 'اردو میں تبدیل کریں'}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <Languages className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isUr ? 'English میں دیکھیں' : 'اردو میں دیکھیں'}</span>
          </button>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isUr ? 'زبان: اردو (RTL)' : 'Language: English'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-[#19212C] px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>{isUr ? 'ری سیٹ' : 'Reset'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={pdfBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-emerald-500/20 dark:border dark:border-emerald-400/50 hover:bg-slate-800 dark:hover:bg-emerald-500/30 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white dark:text-emerald-200 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>
              {pdfBusy
                ? isUr
                  ? 'PDF تیار ہو رہی ہے...'
                  : 'Generating PDF...'
                : isUr
                  ? 'PDF ڈاؤنلوڈ کریں'
                  : 'Download PDF'}
            </span>
          </button>
        </div>
      </div>

      {pdfError && <StatusBanner variant="error">{pdfError}</StatusBanner>}

      {/* Main Input Section */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-5">
        <div className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-6 space-y-2">
            <label htmlFor="land-area-value" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isUr ? 'رقبہ درج کریں (Enter Area)' : 'Enter Land Area'}
            </label>
            <input
              id="land-area-value"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              dir="ltr"
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              placeholder="e.g. 5"
              className={`${inputCls} text-left`}
            />
          </div>

          <div className="sm:col-span-6 space-y-2">
            <label htmlFor="land-area-unit" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isUr ? 'یونٹ منتخب کریں (Select Unit)' : 'Select Unit'}
            </label>
            <select
              id="land-area-unit"
              value={unitId}
              onChange={(e) => setUnitId(e.target.value as LandUnitId)}
              className={`${inputCls} cursor-pointer`}
            >
              {LAND_UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {isUr ? `${u.nameUr} (${u.nameEn})` : `${u.nameEn} (${u.nameUr})`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isUr ? 'فوری مثالیں منتخب کریں:' : 'Quick presets:'}
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_PRESETS.map((p) => {
              const active = unitId === p.unit && inputVal === p.value;
              return (
                <button
                  key={`${p.value}-${p.unit}`}
                  type="button"
                  onClick={() => {
                    setUnitId(p.unit);
                    setValueInput(String(p.value));
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                  }`}
                >
                  {isUr ? p.labelUr : p.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Prominent Green Total Area Box */}
      <div className="rounded-2xl border-2 border-emerald-500 bg-gradient-to-br from-emerald-50 to-green-100/70 dark:from-emerald-950/70 dark:to-green-950/40 p-5 sm:p-6 shadow-sm shadow-emerald-500/15 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
            <Maximize2 className="w-4 h-4" aria-hidden="true" />
            {isUr ? 'کل رقبہ (Total Area)' : 'Total Converted Land Area'}
          </span>
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {isUr ? 'پاکستانی معیار: 1 مرلہ = 225 مربع فٹ' : 'Pakistani Standard: 1 Marla = 225 sq ft'}
          </span>
        </div>

        <p className="text-2xl sm:text-4xl font-extrabold text-emerald-700 dark:text-emerald-400">
          {isUr ? (
            <>
              <span dir="ltr" className="tabular-nums">{result.breakdown.acres}</span> ایکڑ ·{' '}
              <span dir="ltr" className="tabular-nums">{result.breakdown.kanals}</span> کنال ·{' '}
              <span dir="ltr" className="tabular-nums">{formatArea(result.breakdown.marlas)}</span> مرلہ
            </>
          ) : (
            <span className="tabular-nums">
              {result.breakdown.acres} Acre · {result.breakdown.kanals} Kanal · {formatArea(result.breakdown.marlas)} Marla
            </span>
          )}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-emerald-500/30 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
          <span>{isUr ? 'مربع فٹ میں کل رقبہ:' : 'Total Area in Square Feet:'}</span>
          <strong dir="ltr" className="font-bold tabular-nums">
            {formatArea(result.totalSqFt)} sq ft
          </strong>
        </div>
      </div>

      {/* All 6 Units Result Cards */}
      <div className="space-y-3">
        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          {isUr ? 'تمام یونٹس میں خودکار تبدیلی' : 'Converted Results in All Units'}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LAND_UNITS.map((u) => {
            const isSelected = u.id === unitId;
            return (
              <div
                key={u.id}
                onClick={() => setUnitId(u.id)}
                className={`rounded-xl border p-4 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] hover:border-emerald-400/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {isUr ? u.nameUr : u.nameEn}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isUr ? u.nameEn : u.nameUr}
                  </span>
                </div>
                <p
                  dir="ltr"
                  className={`mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums ${
                    isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                  } ${isUr ? 'text-right' : 'text-left'}`}
                >
                  {formatArea(result.values[u.id])}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {isUr ? u.noteUr : u.noteEn}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Optional Land Price Calculator */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Calculator className="w-5 h-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            {isUr ? 'زمین کی قیمت کیلکولیٹر (اختیاری)' : 'Optional Land Price Calculator'}
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-5 space-y-2">
            <label htmlFor="land-price-unit" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              {isUr ? 'قیمت کا حساب' : 'Price Basis'}
            </label>
            <select
              id="land-price-unit"
              value={priceUnit}
              onChange={(e) => setPriceUnit(e.target.value as PriceUnitId)}
              className={`${inputCls} cursor-pointer`}
            >
              <option value="marla">{isUr ? 'فی مرلہ قیمت (Per Marla)' : 'Per Marla (فی مرلہ)'}</option>
              <option value="kanal">{isUr ? 'فی کنال قیمت (Per Kanal)' : 'Per Kanal (فی کنال)'}</option>
              <option value="acre">{isUr ? 'فی ایکڑ قیمت (Per Acre)' : 'Per Acre (فی ایکڑ)'}</option>
            </select>
          </div>

          <div className="sm:col-span-7 space-y-2">
            <label htmlFor="land-price-input" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              {isUr
                ? `فی ${LAND_UNITS.find((u) => u.id === priceUnit)?.nameUr} قیمت (PKR)`
                : `Price per ${LAND_UNITS.find((u) => u.id === priceUnit)?.nameEn} (PKR)`}
            </label>
            <div className="relative">
              <span dir="ltr" className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 text-xs font-bold text-slate-400">
                PKR
              </span>
              <input
                id="land-price-input"
                type="number"
                inputMode="numeric"
                min={0}
                step={50000}
                dir="ltr"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder={isUr ? 'مثال: 2500000' : 'e.g. 2500000'}
                className={`${inputCls} pl-12 text-left`}
              />
            </div>
          </div>
        </div>

        {priceStats.totalPrice > 0 && (
          <div className="grid gap-3 pt-2 sm:grid-cols-12">
            <div className="sm:col-span-6 rounded-xl border border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                {isUr ? 'زمین کی کل قیمت (Total Price)' : 'Total Estimated Land Price'}
              </p>
              <p dir="ltr" className={`text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
                {formatPkr(priceStats.totalPrice)}
              </p>
              <p className="text-xs font-semibold text-emerald-800/80 dark:text-emerald-200/80">
                {formatCroreLakh(priceStats.totalPrice, isUr)}
              </p>
            </div>

            <div className="sm:col-span-6 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-3">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isUr ? 'فی مرلہ' : 'Per Marla'}
                </p>
                <p dir="ltr" className={`mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
                  {formatPkr(priceStats.perMarla)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-3">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isUr ? 'فی کنال' : 'Per Kanal'}
                </p>
                <p dir="ltr" className={`mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
                  {formatPkr(priceStats.perKanal)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-3">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isUr ? 'فی ایکڑ' : 'Per Acre'}
                </p>
                <p dir="ltr" className={`mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
                  {formatPkr(priceStats.perAcre)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pakistani Standard Conversion Chart */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D]">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {isUr ? 'پاکستانی زرعی زمین پیمائش کے معیاری ریٹس' : 'Pakistani Standard Land Conversion Rates'}
          </h3>
        </div>
        <div className="grid gap-px bg-slate-200 dark:bg-[#1B263B] sm:grid-cols-2 lg:grid-cols-4 text-sm">
          {[
            { en: '1 Marla = 225 sq ft', ur: '1 مرلہ = 225 مربع فٹ' },
            { en: '1 Kanal = 20 Marla (4,500 sq ft)', ur: '1 کنال = 20 مرلے (4,500 مربع فٹ)' },
            { en: '1 Acre = 8 Kanal = 160 Marla', ur: '1 ایکڑ = 8 کنال = 160 مرلے' },
            { en: '1 Hectare = 2.471 Acres', ur: '1 ہیکٹر = 2.471 ایکڑ' },
          ].map((item, i) => (
            <div key={i} className="bg-white dark:bg-[#0D1424] p-3.5 text-center">
              <p className="font-bold text-slate-900 dark:text-white">{isUr ? item.ur : item.en}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{isUr ? item.en : item.ur}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Disclaimer */}
      <StatusBanner variant="info">
        {isUr ? (
          <span>
            <strong>نوٹ:</strong> یہ کیلکولیٹر پاکستانی زرعی معیار (1 مرلہ = 225 مربع فٹ) استعمال کرتا ہے۔ بعض ہاؤسنگ سوسائٹیز میں 1 مرلہ 250 یا 272.25 مربع فٹ بھی ہو سکتا ہے، اس لیے خرید و فروخت سے پہلے اپنے مقامی پٹوار یا سوسائٹی کا معیار چیک کریں۔
          </span>
        ) : (
          <span>
            <strong>Note:</strong> Calculations follow the Pakistani standard of 1 Marla = 225 sq ft (1 Kanal = 20 Marla, 1 Acre = 8 Kanal = 160 Marla, 1 Hectare = 2.471 Acres). Some urban housing societies use 250 or 272.25 sq ft per Marla.
          </span>
        )}
      </StatusBanner>
    </div>
  );
}
