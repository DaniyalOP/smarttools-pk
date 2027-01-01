import { Download, Languages, RotateCcw, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { triggerBlobDownload } from '../../../utils/format';
import { StatusBanner } from '../../ui/StatusBanner';

export type WapdaConsumerType =
  | 'lifeline'
  | 'protected'
  | 'normal'
  | 'commercial'
  | 'industrial';

export interface WapdaTariffOption {
  id: WapdaConsumerType;
  rate: number;
  labelEn: string;
  labelUr: string;
  rangeEn: string;
  rangeUr: string;
  recommendedMin?: number;
  recommendedMax?: number;
}

export const WAPDA_FPA_RATE = 5; // Rs. 5 per unit
export const WAPDA_ELECTRICITY_DUTY_RATE = 0.015; // 1.5%
export const WAPDA_TV_FEE = 35; // Rs. 35
export const WAPDA_GST_RATE = 0.17; // 17%

export const WAPDA_TARIFFS: WapdaTariffOption[] = [
  {
    id: 'lifeline',
    rate: 15,
    labelEn: 'Lifeline',
    labelUr: 'لائف لائن (Lifeline)',
    rangeEn: '0–100 units · Rs. 15/unit',
    rangeUr: '0 تا 100 یونٹس · 15 روپے/یونٹ',
    recommendedMin: 0,
    recommendedMax: 100,
  },
  {
    id: 'protected',
    rate: 25,
    labelEn: 'Protected',
    labelUr: 'پروٹیکٹڈ (Protected)',
    rangeEn: '101–200 units · Rs. 25/unit',
    rangeUr: '101 تا 200 یونٹس · 25 روپے/یونٹ',
    recommendedMin: 101,
    recommendedMax: 200,
  },
  {
    id: 'normal',
    rate: 45,
    labelEn: 'Normal',
    labelUr: 'نارمل گھریلو (Normal)',
    rangeEn: '201–300 units · Rs. 45/unit',
    rangeUr: '201 تا 300 یونٹس · 45 روپے/یونٹ',
    recommendedMin: 201,
    recommendedMax: 300,
  },
  {
    id: 'commercial',
    rate: 65,
    labelEn: 'Commercial',
    labelUr: 'کمرشل (Commercial)',
    rangeEn: 'All units · Rs. 65/unit',
    rangeUr: 'تمام یونٹس · 65 روپے/یونٹ',
  },
  {
    id: 'industrial',
    rate: 55,
    labelEn: 'Industrial',
    labelUr: 'صنعتی (Industrial)',
    rangeEn: 'All units · Rs. 55/unit',
    rangeUr: 'تمام یونٹس · 55 روپے/یونٹ',
  },
];

export interface WapdaBillLineItem {
  key: 'energy' | 'fpa' | 'duty' | 'tv' | 'gst';
  labelEn: string;
  labelUr: string;
  formulaEn: string;
  formulaUr: string;
  explanationEn: string;
  explanationUr: string;
  amount: number;
}

export interface WapdaBillResult {
  units: number;
  tariff: WapdaTariffOption;
  energyCharges: number;
  fpaCharges: number;
  electricityDuty: number;
  tvFee: number;
  taxableSubtotal: number;
  gstAmount: number;
  totalBill: number;
  costPerUnit: number;
  items: WapdaBillLineItem[];
}

export function calculateWapdaBill(unitsInput: number, consumerType: WapdaConsumerType): WapdaBillResult {
  const units = Math.max(0, Number.isFinite(unitsInput) ? unitsInput : 0);
  const tariff = WAPDA_TARIFFS.find((t) => t.id === consumerType) ?? WAPDA_TARIFFS[2];

  const energyCharges = units * tariff.rate;
  const fpaCharges = units * WAPDA_FPA_RATE;
  const electricityDuty = energyCharges * WAPDA_ELECTRICITY_DUTY_RATE;
  const tvFee = units > 0 ? WAPDA_TV_FEE : 0;
  const taxableSubtotal = energyCharges + fpaCharges + electricityDuty;
  const gstAmount = taxableSubtotal * WAPDA_GST_RATE;
  const totalBill = taxableSubtotal + tvFee + gstAmount;
  const costPerUnit = units > 0 ? totalBill / units : 0;

  const items: WapdaBillLineItem[] = [
    {
      key: 'energy',
      labelEn: 'Energy Charges',
      labelUr: 'انرجی چارجز (Energy Charges)',
      formulaEn: `${units.toLocaleString('en-PK')} units × Rs. ${tariff.rate}`,
      formulaUr: `${units.toLocaleString('en-PK')} یونٹس × ${tariff.rate} روپے`,
      explanationEn: 'Base cost of the electricity units consumed according to your selected consumer tariff.',
      explanationUr: 'آپ کی منتخب کردہ صارف کی قسم اور ریٹ کے مطابق استعمال شدہ بجلی کے یونٹس کی بنیادی قیمت۔',
      amount: energyCharges,
    },
    {
      key: 'fpa',
      labelEn: 'Fuel Adjustment (FPA)',
      labelUr: 'فیول پرائس ایڈجسٹمنٹ (FPA)',
      formulaEn: `${units.toLocaleString('en-PK')} units × Rs. ${WAPDA_FPA_RATE}`,
      formulaUr: `${units.toLocaleString('en-PK')} یونٹس × ${WAPDA_FPA_RATE} روپے`,
      explanationEn: 'Fuel Price Adjustment covers changes in the fuel cost used to generate electricity (Rs. 5 per unit).',
      explanationUr: 'بجلی بنانے میں استعمال ہونے والے ایندھن کی قیمتوں میں فرق پورا کرنے کے لیے فی یونٹ 5 روپے فیول ایڈجسٹمنٹ۔',
      amount: fpaCharges,
    },
    {
      key: 'duty',
      labelEn: 'Electricity Duty (1.5%)',
      labelUr: 'الیکٹرسٹی ڈیوٹی (1.5%)',
      formulaEn: `1.5% of Rs. ${energyCharges.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`,
      formulaUr: `انرجی چارجز کا 1.5%`,
      explanationEn: 'Provincial duty calculated at 1.5% of base Energy Charges.',
      explanationUr: 'صوبائی حکومت کا ٹیکس جو بنیادی انرجی چارجز پر 1.5 فیصد کے حساب سے لگایا جاتا ہے۔',
      amount: electricityDuty,
    },
    {
      key: 'tv',
      labelEn: 'TV Fee',
      labelUr: 'ٹی وی فیس (TV Fee)',
      formulaEn: units > 0 ? 'Fixed Rs. 35/month' : 'Rs. 0 (0 units)',
      formulaUr: units > 0 ? 'مقررہ 35 روپے ماہانہ' : '0 روپے (0 یونٹس)',
      explanationEn: 'Fixed PTV license fee charged per month on active electricity bills.',
      explanationUr: 'ہر فعال بجلی بل میں شامل پی ٹی وی لائسنس کی مقررہ ماہانہ فیس (35 روپے)۔',
      amount: tvFee,
    },
    {
      key: 'gst',
      labelEn: 'GST (17%)',
      labelUr: 'جی ایس ٹی (GST 17%)',
      formulaEn: `17% of Rs. ${taxableSubtotal.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`,
      formulaUr: `انرجی چارجز + FPA + ڈیوٹی کا 17%`,
      explanationEn: 'General Sales Tax applied at 17% on Energy Charges, FPA, and Electricity Duty combined.',
      explanationUr: 'انرجی چارجز، فیول ایڈجسٹمنٹ اور الیکٹرسٹی ڈیوٹی کے مجموعے پر 17 فیصد جنرل سیلز ٹیکس۔',
      amount: gstAmount,
    },
  ];

  return {
    units,
    tariff,
    energyCharges,
    fpaCharges,
    electricityDuty,
    tvFee,
    taxableSubtotal,
    gstAmount,
    totalBill,
    costPerUnit,
    items,
  };
}

const URDU_FONT_FAMILY =
  "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif";

const QUICK_UNITS = [50, 100, 150, 200, 250, 300, 400];

function formatPkr(value: number): string {
  return `PKR ${value.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPkrWhole(value: number): string {
  return `PKR ${Math.round(value).toLocaleString('en-PK')}`;
}

function formatNum(value: number): string {
  return value.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function suggestResidentialType(units: number): WapdaConsumerType {
  if (units <= 100) return 'lifeline';
  if (units <= 200) return 'protected';
  return 'normal';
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

async function generateWapdaBillPdf(result: WapdaBillResult, lang: 'en' | 'ur'): Promise<void> {
  const isUr = lang === 'ur';
  const width = 1240;
  const height = 1754; // A4
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas for PDF generation.');

  const sansFont = isUr ? URDU_FONT_FAMILY : "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  const numFont = "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";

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
    isUr ? 'واپڈا بجلی بل کیلکولیٹر پاکستان 2026' : 'WAPDA Electricity Bill Calculator Pakistan 2026',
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
      ? `تاریخ رپورٹ: ${dateStr} — smarttools-pk-n1a7.vercel.app`
      : `Generated on ${dateStr} — smarttools-pk-n1a7.vercel.app`,
    anchorX,
    178,
  );

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, 206);
  ctx.lineTo(width - margin, 206);
  ctx.stroke();

  // Total Bill Result Box
  const heroY = 238;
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
    isUr ? 'کل اندازاً بجلی کا بل (Total Bill)' : 'Estimated Total Electricity Bill',
    isUr ? width - margin - 36 : margin + 36,
    heroY + 58,
  );

  ctx.direction = 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#065f46';
  ctx.font = `800 58px ${numFont}`;
  ctx.fillText(
    formatPkr(result.totalBill),
    isUr ? width - margin - 36 : margin + 36,
    heroY + 132,
  );

  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'left' : 'right';
  ctx.fillStyle = '#047857';
  ctx.font = `600 20px ${sansFont}`;
  ctx.fillText(
    isUr ? 'اوسط فی یونٹ لاگت' : 'Effective Rate / Unit',
    isUr ? margin + 36 : width - margin - 36,
    heroY + 76,
  );
  ctx.direction = 'ltr';
  ctx.font = `700 32px ${numFont}`;
  ctx.fillStyle = '#065f46';
  ctx.fillText(
    `Rs. ${result.costPerUnit.toFixed(2)}`,
    isUr ? margin + 36 : width - margin - 36,
    heroY + 128,
  );

  // Summary Cards (3 cols)
  const cardsY = 462;
  const gap = 22;
  const cardW = (contentWidth - gap * 2) / 3;
  const cardH = 112;
  const metaCards = [
    {
      label: isUr ? 'استعمال شدہ یونٹس' : 'Units Consumed',
      value: `${result.units.toLocaleString('en-PK')} kWh`,
    },
    {
      label: isUr ? 'صارف کی قسم' : 'Consumer Type',
      value: isUr ? result.tariff.labelUr.split(' (')[0] : result.tariff.labelEn,
    },
    {
      label: isUr ? 'فی یونٹ ریٹ' : 'Tariff Rate',
      value: `Rs. ${result.tariff.rate}/unit`,
    },
  ];

  metaCards.forEach((c, idx) => {
    const x = margin + idx * (cardW + gap);
    roundRect(ctx, x, cardsY, cardW, cardH, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.direction = isUr ? 'rtl' : 'ltr';
    ctx.textAlign = isUr ? 'right' : 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = `600 18px ${sansFont}`;
    ctx.fillText(c.label, isUr ? x + cardW - 22 : x + 22, cardsY + 42);

    ctx.direction = idx === 1 && isUr ? 'rtl' : 'ltr';
    ctx.textAlign = isUr ? 'right' : 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 26px ${idx === 1 && isUr ? sansFont : numFont}`;
    ctx.fillText(c.value, isUr ? x + cardW - 22 : x + 22, cardsY + 84);
  });

  // Breakdown Table
  const tableTitleY = 636;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 28px ${sansFont}`;
  ctx.fillText(
    isUr ? 'مکمل بل کی تفصیل' : 'Complete Bill Breakdown',
    anchorX,
    tableTitleY,
  );

  const tableY = 666;
  const headerH = 56;
  const rowH = 98;
  const colWidths = [410, 416, 270]; // sum = 1096
  const headers = isUr
    ? ['بل کی مد / چارج', 'فارمولا', 'رقم (PKR)']
    : ['Charge Item', 'Calculation Formula', 'Amount (PKR)'];

  roundRect(ctx, margin, tableY, contentWidth, headerH, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${sansFont}`;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  if (isUr) {
    let cursor = width - margin;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 2 ? 'left' : 'right';
      const tx = i === 2 ? cursor - colWidths[i] + 20 : cursor - 20;
      ctx.fillText(h, tx, tableY + 35);
      cursor -= colWidths[i];
    });
  } else {
    let cursor = margin;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 2 ? 'right' : 'left';
      const tx = i === 2 ? cursor + colWidths[i] - 20 : cursor + 20;
      ctx.fillText(h, tx, tableY + 35);
      cursor += colWidths[i];
    });
  }

  result.items.forEach((item, idx) => {
    const ry = tableY + headerH + idx * rowH;
    ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(margin, ry, contentWidth, rowH);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(margin, ry + rowH);
    ctx.lineTo(width - margin, ry + rowH);
    ctx.stroke();

    if (isUr) {
      const rightCol = width - margin - 20;
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 21px ${sansFont}`;
      ctx.fillText(item.labelUr, rightCol, ry + 38);
      ctx.fillStyle = '#64748b';
      ctx.font = `400 15px ${sansFont}`;
      ctx.fillText(item.explanationUr.slice(0, 68), rightCol, ry + 72);

      const midCol = width - margin - colWidths[0] - 20;
      ctx.fillStyle = '#334155';
      ctx.font = `500 19px ${sansFont}`;
      ctx.fillText(item.formulaUr, midCol, ry + 54);

      const leftCol = margin + 20;
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 22px ${numFont}`;
      ctx.fillText(`PKR ${formatNum(item.amount)}`, leftCol, ry + 54);
    } else {
      const leftCol = margin + 20;
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 21px ${numFont}`;
      ctx.fillText(item.labelEn, leftCol, ry + 38);
      ctx.fillStyle = '#64748b';
      ctx.font = `400 14px ${numFont}`;
      ctx.fillText(item.explanationEn.slice(0, 62), leftCol, ry + 70);

      const midCol = margin + colWidths[0] + 20;
      ctx.fillStyle = '#334155';
      ctx.font = `500 19px ${numFont}`;
      ctx.fillText(item.formulaEn, midCol, ry + 54);

      const rightCol = width - margin - 20;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 22px ${numFont}`;
      ctx.fillText(`PKR ${formatNum(item.amount)}`, rightCol, ry + 54);
    }
  });

  // Total Row
  const totalY = tableY + headerH + result.items.length * rowH;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(margin, totalY, contentWidth, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 23px ${sansFont}`;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillText(isUr ? 'کل قابلِ ادا بل' : 'Total Payable Bill', isUr ? width - margin - 20 : margin + 20, totalY + 42);
  ctx.direction = 'ltr';
  ctx.textAlign = isUr ? 'left' : 'right';
  ctx.fillStyle = '#34d399';
  ctx.font = `800 26px ${numFont}`;
  ctx.fillText(formatPkr(result.totalBill), isUr ? margin + 20 : width - margin - 20, totalY + 42);

  // Disclaimer Box
  const noteY = 1340;
  roundRect(ctx, margin, noteY, contentWidth, 126, 14);
  ctx.fillStyle = '#fffbeb';
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#92400e';
  ctx.font = `700 20px ${sansFont}`;
  ctx.fillText(isUr ? 'اہم وضاحت:' : 'Important Note:', isUr ? width - margin - 24 : margin + 24, noteY + 44);
  ctx.font = `400 18px ${sansFont}`;
  ctx.fillText(
    isUr
      ? 'یہ بل درج شدہ واپڈا ریٹس پر مبنی ایک تخمینہ ہے۔ اصل بل میں سرکاری ٹیرف اور دیگر سرچارجز کا فرق ہو سکتا ہے۔'
      : 'Estimate based on the specified WAPDA tariff rates. Official DISCO/NEPRA bills may include updated slabs or surcharges.',
    isUr ? width - margin - 24 : margin + 24,
    noteY + 88,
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
    `wapda-electricity-bill-${Math.round(result.units)}-units.pdf`,
  );
}

const inputCls =
  'h-12 w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-4 text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition';

export default function WapdaElectricityBillCalculatorTool() {
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [unitsInput, setUnitsInput] = useState<string>('250');
  const [consumerType, setConsumerType] = useState<WapdaConsumerType>('normal');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const isUr = lang === 'ur';
  const units = Math.max(0, parseFloat(unitsInput) || 0);
  const result = useMemo(() => calculateWapdaBill(units, consumerType), [units, consumerType]);

  const suggestedResidential = useMemo(() => {
    if (consumerType === 'commercial' || consumerType === 'industrial' || units === 0) return null;
    const target = suggestResidentialType(units);
    if (target === consumerType) return null;
    return WAPDA_TARIFFS.find((t) => t.id === target) ?? null;
  }, [consumerType, units]);

  const handleReset = () => {
    setUnitsInput('');
    setConsumerType('normal');
    setPdfError(null);
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    setPdfError(null);
    try {
      await generateWapdaBillPdf(result, lang);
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

      {/* Inputs Row */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Units Input */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="wapda-units-input"
              className={`block text-sm font-semibold text-slate-800 dark:text-slate-100 ${isUr ? 'text-right' : 'text-left'}`}
            >
              {isUr ? 'استعمال شدہ یونٹس (Units Consumed)' : 'Units Consumed (kWh)'}
            </label>
            <div className="relative">
              <span
                dir="ltr"
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 text-xs font-bold text-slate-400"
              >
                kWh
              </span>
              <input
                id="wapda-units-input"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                dir="ltr"
                value={unitsInput}
                onChange={(e) => setUnitsInput(e.target.value)}
                placeholder="e.g. 250"
                className={`${inputCls} pl-14 text-left`}
              />
            </div>
            <p className={`text-xs text-slate-500 dark:text-slate-400 ${isUr ? 'leading-relaxed' : ''}`}>
              {isUr
                ? 'اپنے میٹر کی موجودہ اور پچھلی ریڈنگ کا فرق (ماہانہ یونٹس) درج کریں۔'
                : 'Enter the total electricity units consumed in the billing month.'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isUr ? 'فوری یونٹس منتخب کریں:' : 'Quick units:'}
            </p>
            <div className="flex flex-wrap gap-1.5" dir="ltr">
              {QUICK_UNITS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUnitsInput(String(preset))}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    units === preset
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Consumer Type Selection */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {isUr ? 'صارف کی قسم منتخب کریں (Consumer Type)' : 'Select Consumer Type'}
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {WAPDA_TARIFFS.map((tariff) => {
              const active = consumerType === tariff.id;
              return (
                <button
                  key={tariff.id}
                  type="button"
                  onClick={() => setConsumerType(tariff.id)}
                  className={`rounded-xl border p-3 text-start transition-all cursor-pointer ${
                    active
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/35 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] hover:border-emerald-400/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-bold ${
                        active ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isUr ? tariff.labelUr.split(' (')[0] : tariff.labelEn}
                    </span>
                    <span
                      dir="ltr"
                      className={`text-xs font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200/80 dark:bg-[#1B263B] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Rs.{tariff.rate}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {isUr ? tariff.rangeUr : tariff.rangeEn}
                  </p>
                </button>
              );
            })}
          </div>

          {suggestedResidential && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/70 dark:border-amber-500/35 bg-amber-50/80 dark:bg-amber-950/20 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              <span>
                {isUr
                  ? `${units} یونٹس کے لیے عموماً "${suggestedResidential.labelUr.split(' (')[0]}" کیٹیگری مناسب ہوتی ہے۔`
                  : `Tip: ${units} units typically match the "${suggestedResidential.labelEn}" tier (${suggestedResidential.rangeEn}).`}
              </span>
              <button
                type="button"
                onClick={() => setConsumerType(suggestedResidential.id)}
                className="font-bold underline hover:no-underline cursor-pointer"
              >
                {isUr ? 'اس پر سوئچ کریں' : `Switch to ${suggestedResidential.labelEn}`}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Prominent Total Bill Result Box */}
      <div className="grid gap-4 md:grid-cols-12">
        <div className="md:col-span-6 rounded-2xl border-2 border-emerald-500 bg-gradient-to-br from-emerald-50 to-green-100/70 dark:from-emerald-950/70 dark:to-green-950/40 p-5 sm:p-6 shadow-sm shadow-emerald-500/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              <Zap className="w-4 h-4" aria-hidden="true" />
              {isUr ? 'کل اندازاً بجلی کا بل (Total Bill)' : 'Estimated Total Bill'}
            </span>
          </div>
          <p
            dir="ltr"
            className={`text-3xl sm:text-4xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums ${
              isUr ? 'text-right' : 'text-left'
            }`}
          >
            {formatPkr(result.totalBill)}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-emerald-500/30 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
            <span>{isUr ? 'اوسط فی یونٹ قیمت (تمام چارجز سمیت):' : 'All-in average cost per unit:'}</span>
            <strong dir="ltr" className="font-bold tabular-nums">
              Rs. {result.costPerUnit.toFixed(2)} / unit
            </strong>
          </div>
        </div>

        <div className="md:col-span-3 rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 flex flex-col justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
            {isUr ? 'انرجی چارجز + FPA' : 'Energy + FPA'}
          </span>
          <p dir="ltr" className={`text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            {formatPkrWhole(result.energyCharges + result.fpaCharges)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {isUr ? 'بجلی کی اصل لاگت' : 'Base electricity cost'}
          </span>
        </div>

        <div className="md:col-span-3 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/20 p-5 flex flex-col justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300">
            {isUr ? 'کل ٹیکسز اور فیس' : 'Taxes & Fees'}
          </span>
          <p dir="ltr" className={`text-2xl font-extrabold text-rose-700 dark:text-rose-400 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            {formatPkrWhole(result.electricityDuty + result.tvFee + result.gstAmount)}
          </p>
          <span className="text-xs text-rose-600/80 dark:text-rose-300/80">
            {isUr ? 'ڈیوٹی 1.5% + ٹی وی فیس + GST 17%' : 'Duty 1.5% + TV Fee + GST 17%'}
          </span>
        </div>
      </div>

      {/* Complete Bill Breakdown Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D]">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {isUr ? 'مکمل بل بریک ڈاؤن (Bill Breakdown)' : 'Complete WAPDA Bill Breakdown'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#0A101D] text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1B263B]">
              <tr>
                <th className={`px-4 py-3 ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'بل کی مد (Charge)' : 'Charge'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'حساب / فارمولا' : 'Formula'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'رقم (PKR)' : 'Amount (PKR)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1B263B]">
              {result.items.map((item) => (
                <tr key={item.key} className="hover:bg-slate-50/60 dark:hover:bg-[#111827]/50">
                  <td className={`px-4 py-3 align-top ${isUr ? 'text-right' : 'text-left'}`}>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {isUr ? item.labelUr : item.labelEn}
                    </p>
                    <p className={`mt-0.5 text-xs text-slate-500 dark:text-slate-400 ${isUr ? 'leading-6' : ''}`}>
                      {isUr ? item.explanationUr : item.explanationEn}
                    </p>
                  </td>
                  <td className={`px-4 py-3 align-top text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
                    {isUr ? item.formulaUr : item.formulaEn}
                  </td>
                  <td
                    dir="ltr"
                    className={`px-4 py-3 align-top font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap ${
                      isUr ? 'text-left' : 'text-right'
                    }`}
                  >
                    {formatPkr(item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-emerald-50/80 dark:bg-emerald-950/30 border-t-2 border-emerald-500/40 font-bold text-slate-900 dark:text-white">
              <tr>
                <td colSpan={2} className={`px-4 py-3.5 text-base ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'کل قابلِ ادا بل (Total Bill)' : 'Total Payable Bill'}
                </td>
                <td
                  dir="ltr"
                  className={`px-4 py-3.5 text-base sm:text-lg tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap ${
                    isUr ? 'text-left' : 'text-right'
                  }`}
                >
                  {formatPkr(result.totalBill)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Always-available Urdu explanation of every charge when UI is in English */}
      {!isUr && (
        <div
          lang="ur"
          dir="rtl"
          style={{ fontFamily: URDU_FONT_FAMILY }}
          className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 p-5 space-y-3 text-right"
        >
          <h3 className="text-base font-bold text-emerald-800 dark:text-emerald-300">
            اردو میں ہر چارج کی وضاحت
          </h3>
          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 leading-8 list-disc list-inside">
            {result.items.map((item) => (
              <li key={item.key}>
                <strong className="text-slate-900 dark:text-white">{item.labelUr}:</strong>{' '}
                {item.explanationUr}{' '}
                <span dir="ltr" className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  ({formatPkr(item.amount)})
                </span>
              </li>
            ))}
          </ul>
          <p className="pt-2 border-t border-emerald-200/70 dark:border-emerald-500/25 text-sm font-bold text-emerald-900 dark:text-emerald-200">
            مجموعی قابلِ ادا بل:{' '}
            <span dir="ltr" className="tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatPkr(result.totalBill)}
            </span>
          </p>
        </div>
      )}

      {/* Disclaimer */}
      <StatusBanner variant="info">
        {isUr ? (
          <span>
            <strong>نوٹ:</strong> یہ کیلکولیٹر درج شدہ واپڈا ریٹس (Lifeline: 15، Protected: 25، Normal: 45، Commercial: 65، Industrial: 55 روپے/یونٹ، FPA: 5 روپے/یونٹ، Electricity Duty: 1.5%، TV Fee: 35 روپے، GST: 17%) پر 100% مقامی طور پر بل کا تخمینہ لگاتا ہے۔ اصل بل کے لیے ہمیشہ اپنا تازہ DISCO/NEPRA بل چیک کریں۔
          </span>
        ) : (
          <span>
            <strong>Note:</strong> This estimate runs 100% locally in your browser using the specified WAPDA rates (Lifeline Rs. 15, Protected Rs. 25, Normal Rs. 45, Commercial Rs. 65, Industrial Rs. 55/unit; FPA Rs. 5/unit; Electricity Duty 1.5%; TV Fee Rs. 35; GST 17%). Actual DISCO/NEPRA bills may vary due to updated tariffs or surcharges.
          </span>
        )}
      </StatusBanner>
    </div>
  );
}
