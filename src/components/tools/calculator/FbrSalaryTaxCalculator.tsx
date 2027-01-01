import { Download, Languages, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { triggerBlobDownload } from '../../../utils/format';
import { StatusBanner } from '../../ui/StatusBanner';

export interface FbrTaxSlab {
  id: number;
  min: number;
  max: number | null; // null means no upper limit
  rate: number; // percentage, e.g. 5 for 5%
  labelEn: string;
  labelUr: string;
}

export const FBR_2026_27_SLABS: FbrTaxSlab[] = [
  {
    id: 1,
    min: 0,
    max: 600_000,
    rate: 0,
    labelEn: 'Up to Rs. 600,000',
    labelUr: '600,000 روپے تک',
  },
  {
    id: 2,
    min: 600_000,
    max: 1_200_000,
    rate: 5,
    labelEn: 'Rs. 600,001 – 1,200,000',
    labelUr: '600,001 تا 1,200,000 روپے',
  },
  {
    id: 3,
    min: 1_200_000,
    max: 2_200_000,
    rate: 15,
    labelEn: 'Rs. 1,200,001 – 2,200,000',
    labelUr: '1,200,001 تا 2,200,000 روپے',
  },
  {
    id: 4,
    min: 2_200_000,
    max: 3_200_000,
    rate: 25,
    labelEn: 'Rs. 2,200,001 – 3,200,000',
    labelUr: '2,200,001 تا 3,200,000 روپے',
  },
  {
    id: 5,
    min: 3_200_000,
    max: 4_100_000,
    rate: 30,
    labelEn: 'Rs. 3,200,001 – 4,100,000',
    labelUr: '3,200,001 تا 4,100,000 روپے',
  },
  {
    id: 6,
    min: 4_100_000,
    max: null,
    rate: 35,
    labelEn: 'Above Rs. 4,100,000',
    labelUr: '4,100,000 روپے سے اوپر',
  },
];

export interface SlabCalculationRow {
  slab: FbrTaxSlab;
  taxableAmount: number;
  taxAmount: number;
  isActive: boolean;
}

export interface FbrTaxResult {
  monthlySalary: number;
  annualSalary: number;
  annualTax: number;
  monthlyTax: number;
  annualTakeHome: number;
  monthlyTakeHome: number;
  effectiveRate: number;
  marginalRate: number;
  rows: SlabCalculationRow[];
}

export function calculateFbrSalaryTax2026(monthlySalaryInput: number): FbrTaxResult {
  const monthlySalary = Math.max(0, Number.isFinite(monthlySalaryInput) ? monthlySalaryInput : 0);
  const annualSalary = monthlySalary * 12;

  let annualTax = 0;
  let marginalRate = 0;

  const rows: SlabCalculationRow[] = FBR_2026_27_SLABS.map((slab) => {
    const upperBound = slab.max ?? Infinity;
    const isActive = annualSalary > slab.min;
    const taxableAmount = isActive ? Math.max(0, Math.min(annualSalary, upperBound) - slab.min) : 0;
    const taxAmount = (taxableAmount * slab.rate) / 100;

    if (isActive) {
      marginalRate = slab.rate;
    }
    annualTax += taxAmount;

    return {
      slab,
      taxableAmount,
      taxAmount,
      isActive,
    };
  });

  const monthlyTax = annualTax / 12;
  const annualTakeHome = Math.max(0, annualSalary - annualTax);
  const monthlyTakeHome = annualTakeHome / 12;
  const effectiveRate = annualSalary > 0 ? (annualTax / annualSalary) * 100 : 0;

  return {
    monthlySalary,
    annualSalary,
    annualTax,
    monthlyTax,
    annualTakeHome,
    monthlyTakeHome,
    effectiveRate,
    marginalRate,
    rows,
  };
}

const URDU_FONT_FAMILY =
  "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif";

const QUICK_SALARIES = [50_000, 80_000, 100_000, 150_000, 250_000, 400_000, 500_000];

function formatPkr(value: number, showDecimals = false): string {
  return `PKR ${Math.round(showDecimals ? value * 100 : value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-PK');
}

function formatNumberDecimal(value: number): string {
  return value.toLocaleString('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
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

async function generateTaxPdfReport(result: FbrTaxResult, lang: 'en' | 'ur'): Promise<void> {
  const isUr = lang === 'ur';
  const width = 1240;
  const height = 1754; // A4 @ ~150 DPI
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas for PDF generation.');

  const sansFont = isUr ? URDU_FONT_FAMILY : "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  const numFont = "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";

  // White A4 background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Top emerald accent bar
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
  ctx.font = `700 ${isUr ? 38 : 36}px ${sansFont}`;
  ctx.fillText(
    isUr ? 'FBR تنخواہ ٹیکس کیلکولیٹر پاکستان 2026-27' : 'FBR Salary Tax Calculator Pakistan 2026-27',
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
    isUr ? `تاریخ رپورٹ: ${dateStr} — smarttools-pk-n1a7.vercel.app` : `Generated on ${dateStr} — smarttools-pk-n1a7.vercel.app`,
    anchorX,
    178,
  );

  // Divider
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, 206);
  ctx.lineTo(width - margin, 206);
  ctx.stroke();

  // Green Take Home Hero Box
  const heroY = 236;
  const heroH = 190;
  roundRect(ctx, margin, heroY, contentWidth, heroH, 20);
  ctx.fillStyle = '#ecfdf5';
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = `700 24px ${sansFont}`;
  ctx.fillText(
    isUr ? 'ماہانہ خالص تنخواہ (Take Home Salary)' : 'Monthly Take Home Salary',
    isUr ? width - margin - 36 : margin + 36,
    heroY + 56,
  );

  ctx.direction = 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#065f46';
  ctx.font = `800 60px ${numFont}`;
  ctx.fillText(
    `PKR ${formatNumber(result.monthlyTakeHome)}`,
    isUr ? width - margin - 36 : margin + 36,
    heroY + 130,
  );

  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'left' : 'right';
  ctx.fillStyle = '#047857';
  ctx.font = `600 22px ${sansFont}`;
  ctx.fillText(
    isUr ? 'سالانہ خالص تنخواہ' : 'Annual Take Home',
    isUr ? margin + 36 : width - margin - 36,
    heroY + 76,
  );
  ctx.direction = 'ltr';
  ctx.font = `700 34px ${numFont}`;
  ctx.fillStyle = '#065f46';
  ctx.fillText(
    `PKR ${formatNumber(result.annualTakeHome)}`,
    isUr ? margin + 36 : width - margin - 36,
    heroY + 128,
  );

  // Summary 2x2 Grid
  const cardsY = 458;
  const cardGap = 24;
  const cardW = (contentWidth - cardGap) / 2;
  const cardH = 120;
  const summaryCards = [
    {
      label: isUr ? 'ماہانہ تنخواہ (Monthly Salary)' : 'Monthly Gross Salary',
      value: `PKR ${formatNumber(result.monthlySalary)}`,
      color: '#0f172a',
    },
    {
      label: isUr ? 'سالانہ تنخواہ (Annual Salary)' : 'Annual Gross Salary',
      value: `PKR ${formatNumber(result.annualSalary)}`,
      color: '#0f172a',
    },
    {
      label: isUr ? 'ماہانہ ٹیکس (Monthly Tax)' : 'Monthly Income Tax',
      value: `PKR ${formatNumber(result.monthlyTax)}`,
      color: '#be123c',
    },
    {
      label: isUr ? 'سالانہ ٹیکس (Annual Tax)' : 'Annual Income Tax',
      value: `PKR ${formatNumber(result.annualTax)} (${result.effectiveRate.toFixed(2)}%)`,
      color: '#be123c',
    },
  ];

  summaryCards.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = margin + col * (cardW + cardGap);
    const y = cardsY + row * (cardH + cardGap);
    roundRect(ctx, x, y, cardW, cardH, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.direction = isUr ? 'rtl' : 'ltr';
    ctx.textAlign = isUr ? 'right' : 'left';
    ctx.fillStyle = '#475569';
    ctx.font = `600 20px ${sansFont}`;
    ctx.fillText(c.label, isUr ? x + cardW - 24 : x + 24, y + 44);

    ctx.direction = 'ltr';
    ctx.textAlign = isUr ? 'right' : 'left';
    ctx.fillStyle = c.color;
    ctx.font = `700 30px ${numFont}`;
    ctx.fillText(c.value, isUr ? x + cardW - 24 : x + 24, y + 90);
  });

  // Table Heading
  const tableTitleY = 768;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 28px ${sansFont}`;
  ctx.fillText(
    isUr ? 'مرحلہ وار FBR 2026-27 ٹیکس سلیب تفصیل' : 'Step-by-Step FBR 2026-27 Slab Breakdown',
    anchorX,
    tableTitleY,
  );

  // Table
  const tableY = 796;
  const headerH = 56;
  const rowH = 66;
  const colWidths = [430, 140, 263, 263]; // sum = 1096 == contentWidth
  const headers = isUr
    ? ['ٹیکس سلیب (سالانہ)', 'شرح', 'قابلِ ٹیکس رقم', 'سلیب ٹیکس (PKR)']
    : ['Annual Tax Slab', 'Rate', 'Taxable Portion', 'Tax Charged (PKR)'];

  // Header bg
  roundRect(ctx, margin, tableY, contentWidth, headerH, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 19px ${sansFont}`;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  if (isUr) {
    let cursor = width - margin;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'right' : 'left';
      const tx = i === 0 ? cursor - 18 : cursor - colWidths[i] + 18;
      ctx.fillText(h, tx, tableY + 35);
      cursor -= colWidths[i];
    });
  } else {
    let cursor = margin;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'left' : 'right';
      const tx = i === 0 ? cursor + 18 : cursor + colWidths[i] - 18;
      ctx.fillText(h, tx, tableY + 35);
      cursor += colWidths[i];
    });
  }

  // Rows
  result.rows.forEach((row, idx) => {
    const ry = tableY + headerH + idx * rowH;
    ctx.fillStyle = row.isActive ? (idx % 2 === 0 ? '#f0fdf4' : '#ecfdf5') : idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(margin, ry, contentWidth, rowH);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(margin, ry + rowH);
    ctx.lineTo(width - margin, ry + rowH);
    ctx.stroke();

    const vals = [
      isUr ? row.slab.labelUr : row.slab.labelEn,
      `${row.slab.rate}%`,
      row.isActive ? formatNumber(row.taxableAmount) : '—',
      row.isActive ? formatNumber(row.taxAmount) : '0',
    ];

    if (isUr) {
      let cursor = width - margin;
      vals.forEach((v, i) => {
        ctx.direction = i === 0 ? 'rtl' : 'ltr';
        ctx.textAlign = i === 0 ? 'right' : 'left';
        ctx.fillStyle = row.isActive ? '#0f172a' : '#94a3b8';
        ctx.font = `${i === 3 && row.isActive ? '700' : '500'} 20px ${i === 0 ? sansFont : numFont}`;
        const tx = i === 0 ? cursor - 18 : cursor - colWidths[i] + 18;
        ctx.fillText(v, tx, ry + 41);
        cursor -= colWidths[i];
      });
    } else {
      let cursor = margin;
      vals.forEach((v, i) => {
        ctx.direction = 'ltr';
        ctx.textAlign = i === 0 ? 'left' : 'right';
        ctx.fillStyle = row.isActive ? '#0f172a' : '#94a3b8';
        ctx.font = `${i === 3 && row.isActive ? '700' : '500'} 20px ${numFont}`;
        const tx = i === 0 ? cursor + 18 : cursor + colWidths[i] - 18;
        ctx.fillText(v, tx, ry + 41);
        cursor += colWidths[i];
      });
    }
  });

  // Total Row
  const totalY = tableY + headerH + result.rows.length * rowH;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(margin, totalY, contentWidth, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 22px ${sansFont}`;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillText(isUr ? 'کل سالانہ ٹیکس' : 'Total Annual Tax', isUr ? width - margin - 18 : margin + 18, totalY + 40);
  ctx.direction = 'ltr';
  ctx.textAlign = isUr ? 'left' : 'right';
  ctx.font = `700 24px ${numFont}`;
  ctx.fillText(
    `PKR ${formatNumber(result.annualTax)}`,
    isUr ? margin + 18 : width - margin - 18,
    totalY + 40,
  );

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
  ctx.fillText(isUr ? 'اہم وضاحت:' : 'Note:', isUr ? width - margin - 24 : margin + 24, noteY + 42);
  ctx.font = `400 18px ${sansFont}`;
  ctx.fillText(
    isUr
      ? 'یہ حساب FBR 2026-27 کے درج شدہ سلیبس پر مبنی ایک تخمینہ ہے۔ حتمی ٹیکس کے لیے سرکاری FBR نوٹیفکیشن چیک کریں۔'
      : 'Estimate based on the specified FBR 2026-27 tax slabs. Always verify with official FBR / Finance Act notifications.',
    isUr ? width - margin - 24 : margin + 24,
    noteY + 84,
  );

  // Footer
  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 18px ${numFont}`;
  ctx.fillText('SmartTools PK — Free Online Finance & Utility Tools | https://smarttools-pk-n1a7.vercel.app', width / 2, 1690);

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), 'image/png');
  });
  const pngBytes = new Uint8Array(await blob.arrayBuffer());

  // Lazy-load pdf-lib only when the user clicks Download PDF
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 points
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
    `fbr-salary-tax-2026-27-${Math.round(result.monthlySalary)}.pdf`,
  );
}

const inputCls =
  'h-12 w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-4 text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition';

export default function FbrSalaryTaxCalculatorTool() {
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [monthlyInput, setMonthlyInput] = useState<string>('150000');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const isUr = lang === 'ur';
  const monthlySalary = Math.max(0, parseFloat(monthlyInput.replace(/,/g, '')) || 0);
  const result = useMemo(() => calculateFbrSalaryTax2026(monthlySalary), [monthlySalary]);

  const activeSteps = useMemo(() => result.rows.filter((r) => r.isActive), [result.rows]);

  const handleReset = () => {
    setMonthlyInput('');
    setPdfError(null);
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    setPdfError(null);
    try {
      await generateTaxPdfReport(result, lang);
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
      {/* Top Toolbar: Language Toggle + Reset + PDF Download */}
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

      {/* Main Input Card */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="fbr-monthly-salary"
              className={`block text-sm font-semibold text-slate-800 dark:text-slate-100 ${isUr ? 'text-right' : 'text-left'}`}
            >
              {isUr ? 'ماہانہ تنخواہ (روپے / PKR)' : 'Monthly Gross Salary (PKR)'}
            </label>
            <div className="relative">
              <span
                dir="ltr"
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 ${
                  isUr ? 'left-3.5' : 'left-3.5'
                }`}
              >
                PKR
              </span>
              <input
                id="fbr-monthly-salary"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                dir="ltr"
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                placeholder="e.g. 150000"
                className={`${inputCls} pl-12 text-left`}
              />
            </div>
            <p className={`text-xs text-slate-500 dark:text-slate-400 ${isUr ? 'leading-relaxed' : ''}`}>
              {isUr
                ? 'اپنی ماہانہ مجموعی تنخواہ درج کریں؛ سالانہ تنخواہ خود بخود (12 × ماہانہ تنخواہ) حساب ہو جائے گی۔'
                : 'Enter your monthly gross salary; annual salary is automatically calculated (Monthly × 12).'}
            </p>
          </div>

          {/* Quick Salary Presets */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isUr ? 'فوری مثال منتخب کریں:' : 'Quick presets (PKR/month):'}
            </p>
            <div className="flex flex-wrap gap-1.5" dir="ltr">
              {QUICK_SALARIES.map((preset) => {
                const selected = monthlySalary === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMonthlyInput(String(preset))}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      selected
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                    }`}
                  >
                    {(preset / 1000).toLocaleString()}k
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Auto-Calculated Annual Salary Card */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {isUr ? 'سالانہ تنخواہ (خودکار حساب)' : 'Annual Gross Salary (Auto)'}
            </p>
            <p dir="ltr" className={`text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
              {formatPkr(result.annualSalary)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isUr
                ? `${formatNumber(result.monthlySalary)} × 12 ماہ`
                : `PKR ${formatNumber(result.monthlySalary)} × 12 months`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-[#1B263B]">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUr ? 'ٹیکس کی آخری شرح' : 'Top Slab Rate'}
              </p>
              <p dir="ltr" className={`text-base font-bold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
                {result.marginalRate}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUr ? 'اوسط ٹیکس ریٹ' : 'Effective Tax Rate'}
              </p>
              <p dir="ltr" className={`text-base font-bold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
                {result.effectiveRate.toFixed(2)}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Prominent Green Take Home Salary Result Box + Tax Cards */}
      <div className="grid gap-4 md:grid-cols-12">
        <div className="md:col-span-6 rounded-2xl border-2 border-emerald-500 bg-gradient-to-br from-emerald-50 to-green-100/70 dark:from-emerald-950/70 dark:to-green-950/40 p-5 sm:p-6 shadow-sm shadow-emerald-500/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              {isUr ? 'ماہانہ Take Home تنخواہ (ٹیکس کے بعد)' : 'Monthly Take Home Salary'}
            </span>
          </div>
          <p
            dir="ltr"
            className={`text-3xl sm:text-4xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums ${
              isUr ? 'text-right' : 'text-left'
            }`}
          >
            {formatPkr(result.monthlyTakeHome)}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-emerald-500/30 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
            <span>{isUr ? 'سالانہ Take Home تنخواہ:' : 'Annual Take Home:'}</span>
            <strong dir="ltr" className="font-bold tabular-nums">
              {formatPkr(result.annualTakeHome)}
            </strong>
          </div>
        </div>

        <div className="md:col-span-3 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/20 p-5 flex flex-col justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300">
            {isUr ? 'ماہانہ ٹیکس' : 'Monthly Tax'}
          </span>
          <p dir="ltr" className={`text-2xl sm:text-3xl font-extrabold text-rose-700 dark:text-rose-400 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            {formatPkr(result.monthlyTax)}
          </p>
          <span className="text-xs text-rose-600/80 dark:text-rose-300/80">
            {isUr ? 'ہر ماہ تنخواہ سے کٹوتی' : 'Deducted per month'}
          </span>
        </div>

        <div className="md:col-span-3 rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 flex flex-col justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
            {isUr ? 'سالانہ ٹیکس' : 'Annual Tax'}
          </span>
          <p dir="ltr" className={`text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            {formatPkr(result.annualTax)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {isUr ? 'مکمل مالی سال کا ٹیکس' : 'Full fiscal year (2026-27)'}
          </span>
        </div>
      </div>

      {/* Step-by-Step Calculation Box */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-4">
        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          {isUr ? 'مرحلہ وار حساب (Step-by-Step Calculation)' : 'Step-by-Step Tax Calculation'}
        </h3>

        {result.annualSalary === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isUr
              ? 'مرحلہ وار ٹیکس کا حساب دیکھنے کے لیے اوپر ماہانہ تنخواہ درج کریں۔'
              : 'Enter your monthly salary above to see the full step-by-step tax calculation.'}
          </p>
        ) : (
          <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
            <li className="leading-relaxed">
              {isUr ? (
                <>
                  <strong>سالانہ تنخواہ:</strong>{' '}
                  <span dir="ltr" className="font-mono font-semibold tabular-nums">
                    {formatNumber(result.monthlySalary)} × 12 = PKR {formatNumber(result.annualSalary)}
                  </span>
                </>
              ) : (
                <>
                  <strong>Annual Salary:</strong>{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    PKR {formatNumber(result.monthlySalary)} × 12 = PKR {formatNumber(result.annualSalary)}
                  </span>
                </>
              )}
            </li>

            {activeSteps.map((row) => (
              <li key={row.slab.id} className="leading-relaxed">
                {isUr ? (
                  <>
                    <strong>{row.slab.labelUr}:</strong>{' '}
                    <span dir="ltr" className="font-mono tabular-nums">
                      {formatNumber(row.taxableAmount)} × {row.slab.rate}% ={' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        PKR {formatNumberDecimal(row.taxAmount)}
                      </strong>
                    </span>{' '}
                    {row.slab.rate === 0 ? '(ٹیکس معاف ہے)' : ''}
                  </>
                ) : (
                  <>
                    <strong>{row.slab.labelEn} ({row.slab.rate}%):</strong>{' '}
                    <span className="font-mono tabular-nums">
                      PKR {formatNumber(row.taxableAmount)} × {row.slab.rate}% ={' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        PKR {formatNumberDecimal(row.taxAmount)}
                      </strong>
                    </span>
                    {row.slab.rate === 0 ? ' (tax exempt)' : ''}
                  </>
                )}
              </li>
            ))}

            <li className="leading-relaxed pt-2 border-t border-slate-100 dark:border-[#1B263B]">
              {isUr ? (
                <>
                  <strong>کل سالانہ ٹیکس اور ماہانہ کٹوتی:</strong> سالانہ ٹیکس{' '}
                  <span dir="ltr" className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    PKR {formatNumber(result.annualTax)}
                  </span>{' '}
                  ÷ 12 ={' '}
                  <span dir="ltr" className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    PKR {formatNumber(result.monthlyTax)}
                  </span>{' '}
                  ماہانہ۔
                </>
              ) : (
                <>
                  <strong>Total Tax & Monthly Deduction:</strong> Annual tax{' '}
                  <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    PKR {formatNumber(result.annualTax)}
                  </span>{' '}
                  ÷ 12 ={' '}
                  <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    PKR {formatNumber(result.monthlyTax)}
                  </span>{' '}
                  per month.
                </>
              )}
            </li>

            <li className="leading-relaxed">
              {isUr ? (
                <>
                  <strong>ماہانہ Take Home تنخواہ:</strong>{' '}
                  <span dir="ltr" className="font-mono font-semibold tabular-nums">
                    {formatNumber(result.monthlySalary)} − {formatNumber(result.monthlyTax)} ={' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      PKR {formatNumber(result.monthlyTakeHome)}
                    </strong>
                  </span>
                </>
              ) : (
                <>
                  <strong>Monthly Take Home Salary:</strong>{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    PKR {formatNumber(result.monthlySalary)} − PKR {formatNumber(result.monthlyTax)} ={' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      PKR {formatNumber(result.monthlyTakeHome)}
                    </strong>
                  </span>
                </>
              )}
            </li>
          </ol>
        )}

        {/* Always-available concise Urdu explanation when UI is in English */}
        {!isUr && result.annualSalary > 0 && (
          <div
            lang="ur"
            dir="rtl"
            style={{ fontFamily: URDU_FONT_FAMILY }}
            className="mt-4 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 p-4 space-y-1.5 text-right"
          >
            <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
              اردو میں آسان وضاحت
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-8">
              آپ کی ماہانہ تنخواہ <span dir="ltr" className="font-semibold tabular-nums">PKR {formatNumber(result.monthlySalary)}</span> اور
              سالانہ تنخواہ <span dir="ltr" className="font-semibold tabular-nums">PKR {formatNumber(result.annualSalary)}</span> ہے۔
              FBR 2026-27 کے سلیبس کے مطابق پہلی 600,000 روپے پر کوئی ٹیکس نہیں لگتا، اور اس سے اوپر صرف متعلقہ حصے پر بتدریج شرح لاگو ہوتی ہے۔
              اس طرح آپ کا سالانہ ٹیکس <span dir="ltr" className="font-semibold text-rose-700 dark:text-rose-400 tabular-nums">PKR {formatNumber(result.annualTax)}</span>{' '}
              (ماہانہ <span dir="ltr" className="font-semibold text-rose-700 dark:text-rose-400 tabular-nums">PKR {formatNumber(result.monthlyTax)}</span>) بنتا ہے اور
              آپ کو ٹیکس کٹوتی کے بعد ماہانہ{' '}
              <span dir="ltr" className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">PKR {formatNumber(result.monthlyTakeHome)}</span>{' '}
              (Take Home) ملیں گے۔
            </p>
          </div>
        )}
      </div>

      {/* Complete FBR 2026-27 Slab Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D]">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {isUr ? 'FBR 2026-27 ٹیکس سلیب ٹیبل' : 'FBR 2026-27 Income Tax Slabs Breakdown'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#0A101D] text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1B263B]">
              <tr>
                <th className={`px-4 py-3 ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'سالانہ آمدنی سلیب' : 'Annual Income Slab'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'ٹیکس شرح' : 'Tax Rate'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'قابلِ ٹیکس رقم' : 'Taxable Portion'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'ٹیکس رقم (PKR)' : 'Tax Charged (PKR)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1B263B]">
              {result.rows.map((row) => (
                <tr
                  key={row.slab.id}
                  className={
                    row.isActive
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 text-slate-900 dark:text-white'
                      : 'text-slate-400 dark:text-slate-500'
                  }
                >
                  <td className={`px-4 py-3 font-medium ${isUr ? 'text-right' : 'text-left'}`}>
                    {isUr ? row.slab.labelUr : row.slab.labelEn}
                  </td>
                  <td dir="ltr" className={`px-4 py-3 tabular-nums font-semibold ${isUr ? 'text-left' : 'text-right'}`}>
                    {row.slab.rate}%
                  </td>
                  <td dir="ltr" className={`px-4 py-3 tabular-nums ${isUr ? 'text-left' : 'text-right'}`}>
                    {row.isActive ? formatNumber(row.taxableAmount) : '—'}
                  </td>
                  <td
                    dir="ltr"
                    className={`px-4 py-3 tabular-nums font-semibold ${
                      row.isActive && row.taxAmount > 0 ? 'text-rose-600 dark:text-rose-400' : ''
                    } ${isUr ? 'text-left' : 'text-right'}`}
                  >
                    {row.isActive ? formatNumber(row.taxAmount) : '0'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/90 dark:bg-[#0A101D] border-t border-slate-200 dark:border-[#1B263B] font-bold text-slate-900 dark:text-white">
              <tr>
                <td colSpan={3} className={`px-4 py-3 ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'کل سالانہ ٹیکس' : 'Total Annual Income Tax'}
                </td>
                <td dir="ltr" className={`px-4 py-3 tabular-nums text-rose-600 dark:text-rose-400 ${isUr ? 'text-left' : 'text-right'}`}>
                  {formatPkr(result.annualTax)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Disclaimer */}
      <StatusBanner variant="info">
        {isUr ? (
          <span>
            <strong>نوٹ:</strong> یہ کیلکولیٹر FBR 2026-27 کے دیے گئے پروگریسو سلیبس (0%، 5%، 15%، 25%، 30%، 35%) کی بنیاد پر 100% مقامی طور پر تخمینہ لگاتا ہے۔ حتمی ریٹرن یا تنخواہ سے کٹوتی کے لیے سرکاری FBR اور Finance Act کی تازہ ترین شرحوں سے تصدیق کریں۔
          </span>
        ) : (
          <span>
            <strong>Note:</strong> This calculator runs 100% locally in your browser using the specified FBR 2026-27 progressive slabs (0%, 5%, 15%, 25%, 30%, 35%). For official filing or payroll deductions, always verify against the latest FBR / Finance Act notifications.
          </span>
        )}
      </StatusBanner>
    </div>
  );
}
