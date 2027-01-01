import { Building2, Download, Languages, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { triggerBlobDownload } from '../../../utils/format';
import { StatusBanner } from '../../ui/StatusBanner';

export type PakistanProvinceId = 'punjab' | 'sindh' | 'kpk' | 'balochistan' | 'islamabad';
export type PropertyTypeId = 'plot' | 'house' | 'commercial' | 'apartment';

export interface ProvinceTaxRate {
  id: PakistanProvinceId;
  nameEn: string;
  nameUr: string;
  stampDutyRate: number; // %
  cvtRate: number; // %
  registrationRate: number; // %
}

export interface PropertyTypeOption {
  id: PropertyTypeId;
  nameEn: string;
  nameUr: string;
}

export const PROVINCE_TAX_RATES: ProvinceTaxRate[] = [
  {
    id: 'punjab',
    nameEn: 'Punjab',
    nameUr: 'پنجاب',
    stampDutyRate: 3,
    cvtRate: 2,
    registrationRate: 1,
  },
  {
    id: 'sindh',
    nameEn: 'Sindh',
    nameUr: 'سندھ',
    stampDutyRate: 3,
    cvtRate: 2,
    registrationRate: 1,
  },
  {
    id: 'kpk',
    nameEn: 'KPK',
    nameUr: 'خیبر پختونخوا (KPK)',
    stampDutyRate: 2.5,
    cvtRate: 1.5,
    registrationRate: 1,
  },
  {
    id: 'balochistan',
    nameEn: 'Balochistan',
    nameUr: 'بلوچستان',
    stampDutyRate: 2,
    cvtRate: 1,
    registrationRate: 1,
  },
  {
    id: 'islamabad',
    nameEn: 'Islamabad',
    nameUr: 'اسلام آباد',
    stampDutyRate: 3,
    cvtRate: 2,
    registrationRate: 1,
  },
];

export const PROPERTY_TYPES: PropertyTypeOption[] = [
  { id: 'plot', nameEn: 'Plot', nameUr: 'پلاٹ' },
  { id: 'house', nameEn: 'House', nameUr: 'مکان / گھر' },
  { id: 'commercial', nameEn: 'Commercial', nameUr: 'کمرشل' },
  { id: 'apartment', nameEn: 'Apartment', nameUr: 'اپارٹمنٹ / فلیٹ' },
];

export interface TaxLineItem {
  key: 'stamp' | 'cvt' | 'registration';
  labelEn: string;
  labelUr: string;
  rate: number;
  amount: number;
  explanationEn: string;
  explanationUr: string;
}

export interface PropertyTaxResult {
  propertyValue: number;
  province: ProvinceTaxRate;
  propertyType: PropertyTypeOption;
  stampDuty: number;
  cvt: number;
  registrationFee: number;
  totalTaxRate: number;
  totalTaxes: number;
  totalCost: number;
  items: TaxLineItem[];
}

export function calculatePropertyStampDuty(
  propertyValueInput: number,
  provinceId: PakistanProvinceId,
  propertyTypeId: PropertyTypeId,
): PropertyTaxResult {
  const propertyValue = Math.max(0, Number.isFinite(propertyValueInput) ? propertyValueInput : 0);
  const province = PROVINCE_TAX_RATES.find((p) => p.id === provinceId) ?? PROVINCE_TAX_RATES[0];
  const propertyType = PROPERTY_TYPES.find((t) => t.id === propertyTypeId) ?? PROPERTY_TYPES[0];

  const stampDuty = (propertyValue * province.stampDutyRate) / 100;
  const cvt = (propertyValue * province.cvtRate) / 100;
  const registrationFee = (propertyValue * province.registrationRate) / 100;
  const totalTaxRate = province.stampDutyRate + province.cvtRate + province.registrationRate;
  const totalTaxes = stampDuty + cvt + registrationFee;
  const totalCost = propertyValue + totalTaxes;

  const items: TaxLineItem[] = [
    {
      key: 'stamp',
      labelEn: 'Stamp Duty',
      labelUr: 'اسٹامپ ڈیوٹی (Stamp Duty)',
      rate: province.stampDutyRate,
      amount: stampDuty,
      explanationEn:
        'Provincial government duty paid on the official property transfer deed (registry/sale deed) value.',
      explanationUr:
        'پراپرٹی کی رجسٹری یا بیع نامہ (Transfer Deed) پر صوبائی حکومت کی جانب سے عائد کردہ سرکاری ڈیوٹی۔',
    },
    {
      key: 'cvt',
      labelEn: 'Capital Value Tax (CVT)',
      labelUr: 'کیپیٹل ویلیو ٹیکس (CVT)',
      rate: province.cvtRate,
      amount: cvt,
      explanationEn:
        'Tax applied on the capital value of immovable property at the time of purchase or transfer.',
      explanationUr:
        'جائیداد کی خریداری یا منتقلی کے وقت اس کی سرکاری مالیت پر لاگو ہونے والا کیپیٹل ویلیو ٹیکس۔',
    },
    {
      key: 'registration',
      labelEn: 'Registration Fee',
      labelUr: 'رجسٹریشن فیس (Registration Fee)',
      rate: province.registrationRate,
      amount: registrationFee,
      explanationEn:
        'Fee paid to the Sub-Registrar office to legally record the property ownership in government land records.',
      explanationUr:
        'سب رجسٹرار آفس میں جائیداد کی ملکیت کو سرکاری ریکارڈ میں قانونی طور پر درج کروانے کی فیس۔',
    },
  ];

  return {
    propertyValue,
    province,
    propertyType,
    stampDuty,
    cvt,
    registrationFee,
    totalTaxRate,
    totalTaxes,
    totalCost,
    items,
  };
}

const URDU_FONT_FAMILY =
  "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif";

const QUICK_VALUES = [
  { value: 5_000_000, labelEn: '50 Lakh', labelUr: '50 لاکھ' },
  { value: 10_000_000, labelEn: '1 Crore', labelUr: '1 کروڑ' },
  { value: 15_000_000, labelEn: '1.5 Crore', labelUr: '1.5 کروڑ' },
  { value: 25_000_000, labelEn: '2.5 Crore', labelUr: '2.5 کروڑ' },
  { value: 50_000_000, labelEn: '5 Crore', labelUr: '5 کروڑ' },
];

function formatPkr(value: number): string {
  return `PKR ${Math.round(value).toLocaleString('en-PK')}`;
}

function formatNum(value: number): string {
  return Math.round(value).toLocaleString('en-PK');
}

function formatCroreLakh(value: number, isUr: boolean): string {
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

async function generatePropertyTaxPdf(result: PropertyTaxResult, lang: 'en' | 'ur'): Promise<void> {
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
  ctx.font = `700 ${isUr ? 36 : 34}px ${sansFont}`;
  ctx.fillText(
    isUr ? 'پراپرٹی اسٹامپ ڈیوٹی کیلکولیٹر پاکستان 2026' : 'Property Stamp Duty Calculator Pakistan 2026',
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

  // Total Cost Green Box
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
    isUr ? 'کل لاگت (پراپرٹی قیمت + سرکاری ٹیکس)' : 'Total Property Acquisition Cost',
    isUr ? width - margin - 36 : margin + 36,
    heroY + 56,
  );

  ctx.direction = 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#065f46';
  ctx.font = `800 54px ${numFont}`;
  ctx.fillText(
    formatPkr(result.totalCost),
    isUr ? width - margin - 36 : margin + 36,
    heroY + 130,
  );

  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'left' : 'right';
  ctx.fillStyle = '#047857';
  ctx.font = `600 20px ${sansFont}`;
  ctx.fillText(
    isUr ? `کل ٹیکسز (${result.totalTaxRate}%)` : `Total Taxes (${result.totalTaxRate}%)`,
    isUr ? margin + 36 : width - margin - 36,
    heroY + 76,
  );
  ctx.direction = 'ltr';
  ctx.font = `700 32px ${numFont}`;
  ctx.fillStyle = '#be123c';
  ctx.fillText(
    formatPkr(result.totalTaxes),
    isUr ? margin + 36 : width - margin - 36,
    heroY + 128,
  );

  // Meta Summary Cards (3 cols)
  const cardsY = 460;
  const gap = 22;
  const cardW = (contentWidth - gap * 2) / 3;
  const cardH = 112;
  const metaCards = [
    {
      label: isUr ? 'صوبہ' : 'Province',
      value: isUr ? result.province.nameUr.split(' (')[0] : result.province.nameEn,
      isTextUr: isUr,
    },
    {
      label: isUr ? 'پراپرٹی کی قسم' : 'Property Type',
      value: isUr ? result.propertyType.nameUr : result.propertyType.nameEn,
      isTextUr: isUr,
    },
    {
      label: isUr ? 'پراپرٹی کی قیمت' : 'Property Value',
      value: formatCroreLakh(result.propertyValue, isUr),
      isTextUr: isUr,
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

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 25px ${c.isTextUr ? sansFont : numFont}`;
    ctx.fillText(c.value, isUr ? x + cardW - 22 : x + 22, cardsY + 84);
  });

  // Selected Province Tax Breakdown
  const t1TitleY = 630;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 27px ${sansFont}`;
  ctx.fillText(
    isUr
      ? `${result.province.nameUr.split(' (')[0]} ٹیکس بریک ڈاؤن`
      : `${result.province.nameEn} Tax Breakdown`,
    anchorX,
    t1TitleY,
  );

  const t1Y = 656;
  const h1 = 52;
  const r1 = 80;
  const cw1 = [540, 200, 356]; // sum 1096
  const hdr1 = isUr ? ['ٹیکس کی مد', 'شرح', 'رقم (PKR)'] : ['Tax / Fee', 'Rate', 'Amount (PKR)'];

  roundRect(ctx, margin, t1Y, contentWidth, h1, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 19px ${sansFont}`;
  if (isUr) {
    let cur = width - margin;
    hdr1.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'right' : 'left';
      ctx.fillText(h, i === 0 ? cur - 20 : cur - cw1[i] + 20, t1Y + 33);
      cur -= cw1[i];
    });
  } else {
    let cur = margin;
    hdr1.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillText(h, i === 0 ? cur + 20 : cur + cw1[i] - 20, t1Y + 33);
      cur += cw1[i];
    });
  }

  result.items.forEach((item, idx) => {
    const ry = t1Y + h1 + idx * r1;
    ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(margin, ry, contentWidth, r1);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(margin, ry + r1);
    ctx.lineTo(width - margin, ry + r1);
    ctx.stroke();

    if (isUr) {
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 20px ${sansFont}`;
      ctx.fillText(item.labelUr, width - margin - 20, ry + 34);
      ctx.fillStyle = '#64748b';
      ctx.font = `400 14px ${sansFont}`;
      ctx.fillText(item.explanationUr.slice(0, 72), width - margin - 20, ry + 62);

      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#334155';
      ctx.font = `700 20px ${numFont}`;
      ctx.fillText(`${item.rate}%`, width - margin - cw1[0] - cw1[1] + 20, ry + 48);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(formatPkr(item.amount), margin + 20, ry + 48);
    } else {
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 20px ${numFont}`;
      ctx.fillText(item.labelEn, margin + 20, ry + 34);
      ctx.fillStyle = '#64748b';
      ctx.font = `400 14px ${numFont}`;
      ctx.fillText(item.explanationEn.slice(0, 68), margin + 20, ry + 62);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = `700 20px ${numFont}`;
      ctx.fillText(`${item.rate}%`, margin + cw1[0] + cw1[1] - 20, ry + 48);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(formatPkr(item.amount), width - margin - 20, ry + 48);
    }
  });

  // Province Comparison Table
  const t2TitleY = 1012;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 25px ${sansFont}`;
  ctx.fillText(
    isUr ? 'صوبہ وار موازنہ (تمام صوبے)' : 'Province-Wise Comparison',
    anchorX,
    t2TitleY,
  );

  const t2Y = 1036;
  const h2 = 48;
  const r2 = 54;
  const cw2 = [256, 200, 190, 190, 260]; // sum 1096
  const hdr2 = isUr
    ? ['صوبہ', 'اسٹامپ ڈیوٹی', 'CVT', 'رجسٹریشن', 'کل ٹیکسز (PKR)']
    : ['Province', 'Stamp Duty', 'CVT', 'Registration', 'Total Taxes (PKR)'];

  roundRect(ctx, margin, t2Y, contentWidth, h2, 8);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 17px ${sansFont}`;
  if (isUr) {
    let cur = width - margin;
    hdr2.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'right' : 'left';
      ctx.fillText(h, i === 0 ? cur - 16 : cur - cw2[i] + 16, t2Y + 31);
      cur -= cw2[i];
    });
  } else {
    let cur = margin;
    hdr2.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillText(h, i === 0 ? cur + 16 : cur + cw2[i] - 16, t2Y + 31);
      cur += cw2[i];
    });
  }

  PROVINCE_TAX_RATES.forEach((p, idx) => {
    const ry = t2Y + h2 + idx * r2;
    const isSelected = p.id === result.province.id;
    ctx.fillStyle = isSelected ? '#ecfdf5' : idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(margin, ry, contentWidth, r2);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, ry + r2);
    ctx.lineTo(width - margin, ry + r2);
    ctx.stroke();

    const pTotalRate = p.stampDutyRate + p.cvtRate + p.registrationRate;
    const pTotalTax = (result.propertyValue * pTotalRate) / 100;
    const vals = [
      isUr ? p.nameUr.split(' (')[0] : p.nameEn,
      `${p.stampDutyRate}%`,
      `${p.cvtRate}%`,
      `${p.registrationRate}%`,
      `${formatPkr(pTotalTax)} (${pTotalRate}%)`,
    ];

    if (isUr) {
      let cur = width - margin;
      vals.forEach((v, i) => {
        ctx.direction = i === 0 ? 'rtl' : 'ltr';
        ctx.textAlign = i === 0 ? 'right' : 'left';
        ctx.fillStyle = isSelected ? '#065f46' : '#0f172a';
        ctx.font = `${isSelected || i === 4 ? '700' : '500'} 17px ${i === 0 ? sansFont : numFont}`;
        ctx.fillText(v, i === 0 ? cur - 16 : cur - cw2[i] + 16, ry + 34);
        cur -= cw2[i];
      });
    } else {
      let cur = margin;
      vals.forEach((v, i) => {
        ctx.direction = 'ltr';
        ctx.textAlign = i === 0 ? 'left' : 'right';
        ctx.fillStyle = isSelected ? '#065f46' : '#0f172a';
        ctx.font = `${isSelected || i === 4 ? '700' : '500'} 17px ${numFont}`;
        ctx.fillText(v, i === 0 ? cur + 16 : cur + cw2[i] - 16, ry + 34);
        cur += cw2[i];
      });
    }
  });

  // Disclaimer Box
  const noteY = 1410;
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
      ? 'یہ حساب درج شدہ صوبائی شرحوں پر مبنی ایک تخمینہ ہے۔ حتمی رجسٹری سے پہلے DC/FBR ویلیویشن اور مقامی آفس سے تصدیق کریں۔'
      : 'Estimate based on the specified provincial rates. Verify DC/FBR valuation and filer/non-filer WHT with your local registrar.',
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

  // Lazy-load pdf-lib only on click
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
    `property-stamp-duty-${result.province.id}-${Math.round(result.propertyValue)}.pdf`,
  );
}

const inputCls =
  'h-12 w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-4 text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition';

export default function PropertyStampDutyCalculatorTool() {
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [provinceId, setProvinceId] = useState<PakistanProvinceId>('punjab');
  const [propertyTypeId, setPropertyTypeId] = useState<PropertyTypeId>('plot');
  const [valueInput, setValueInput] = useState<string>('10000000');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const isUr = lang === 'ur';
  const propertyValue = Math.max(0, parseFloat(valueInput.replace(/,/g, '')) || 0);
  const result = useMemo(
    () => calculatePropertyStampDuty(propertyValue, provinceId, propertyTypeId),
    [propertyValue, provinceId, propertyTypeId],
  );

  const handleReset = () => {
    setValueInput('');
    setProvinceId('punjab');
    setPropertyTypeId('plot');
    setPdfError(null);
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    setPdfError(null);
    try {
      await generatePropertyTaxPdf(result, lang);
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

      {/* Inputs Section */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Property Value + Property Type */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="property-value-input"
              className={`block text-sm font-semibold text-slate-800 dark:text-slate-100 ${isUr ? 'text-right' : 'text-left'}`}
            >
              {isUr ? 'پراپرٹی کی قیمت (PKR)' : 'Property Value (PKR)'}
            </label>
            <div className="relative">
              <span
                dir="ltr"
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 text-xs font-bold text-slate-400"
              >
                PKR
              </span>
              <input
                id="property-value-input"
                type="number"
                inputMode="numeric"
                min={0}
                step={100000}
                dir="ltr"
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                placeholder="e.g. 10000000"
                className={`${inputCls} pl-12 text-left`}
              />
            </div>
            {propertyValue > 0 && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {formatCroreLakh(propertyValue, isUr)}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_VALUES.map((q) => (
                <button
                  key={q.value}
                  type="button"
                  onClick={() => setValueInput(String(q.value))}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    propertyValue === q.value
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                  }`}
                >
                  {isUr ? q.labelUr : q.labelEn}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isUr ? 'پراپرٹی کی قسم (Property Type)' : 'Property Type'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PROPERTY_TYPES.map((type) => {
                const active = propertyTypeId === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setPropertyTypeId(type.id)}
                    className={`rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-400/60'
                    }`}
                  >
                    {isUr ? type.nameUr : type.nameEn}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Province Selection */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {isUr ? 'صوبہ منتخب کریں (Select Province)' : 'Select Province / Territory'}
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {PROVINCE_TAX_RATES.map((prov) => {
              const active = provinceId === prov.id;
              const sumRate = prov.stampDutyRate + prov.cvtRate + prov.registrationRate;
              return (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => setProvinceId(prov.id)}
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
                      {isUr ? prov.nameUr.split(' (')[0] : prov.nameEn}
                    </span>
                    <span
                      dir="ltr"
                      className={`text-xs font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200/80 dark:bg-[#1B263B] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {sumRate}%
                    </span>
                  </div>
                  <p dir="ltr" className={`mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
                    Stamp {prov.stampDutyRate}% · CVT {prov.cvtRate}% · Reg {prov.registrationRate}%
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Prominent Total Cost Result Box */}
      <div className="grid gap-4 md:grid-cols-12">
        <div className="md:col-span-6 rounded-2xl border-2 border-emerald-500 bg-gradient-to-br from-emerald-50 to-green-100/70 dark:from-emerald-950/70 dark:to-green-950/40 p-5 sm:p-6 shadow-sm shadow-emerald-500/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              <Building2 className="w-4 h-4" aria-hidden="true" />
              {isUr ? 'کل لاگت (Total Cost)' : 'Total Property Cost'}
            </span>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {isUr ? result.province.nameUr.split(' (')[0] : result.province.nameEn} ·{' '}
              {isUr ? result.propertyType.nameUr : result.propertyType.nameEn}
            </span>
          </div>
          <p
            dir="ltr"
            className={`text-3xl sm:text-4xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums ${
              isUr ? 'text-right' : 'text-left'
            }`}
          >
            {formatPkr(result.totalCost)}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-emerald-500/30 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
            <span>{isUr ? 'پراپرٹی قیمت + کل ٹیکسز:' : 'Property Value + All Fees:'}</span>
            <strong dir="ltr" className="font-bold tabular-nums">
              {formatNum(result.propertyValue)} + {formatNum(result.totalTaxes)}
            </strong>
          </div>
        </div>

        <div className="md:col-span-3 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/20 p-5 flex flex-col justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300">
            {isUr ? 'کل سرکاری ٹیکسز' : 'Total Taxes & Fees'}
          </span>
          <p dir="ltr" className={`text-2xl font-extrabold text-rose-700 dark:text-rose-400 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            {formatPkr(result.totalTaxes)}
          </p>
          <span className="text-xs text-rose-600/80 dark:text-rose-300/80">
            {isUr ? `مجموعی شرح: ${result.totalTaxRate}%` : `Combined rate: ${result.totalTaxRate}%`}
          </span>
        </div>

        <div className="md:col-span-3 rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 flex flex-col justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
            {isUr ? 'اسٹامپ ڈیوٹی' : 'Stamp Duty'}
          </span>
          <p dir="ltr" className={`text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            {formatPkr(result.stampDuty)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {result.province.stampDutyRate}% ({isUr ? result.province.nameUr.split(' (')[0] : result.province.nameEn})
          </span>
        </div>
      </div>

      {/* Selected Province Breakdown Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D]">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {isUr
              ? `${result.province.nameUr.split(' (')[0]} — ٹیکس اور فیس کی مکمل تفصیل`
              : `${result.province.nameEn} — Complete Stamp Duty & Fee Breakdown`}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#0A101D] text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1B263B]">
              <tr>
                <th className={`px-4 py-3 ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'ٹیکس / فیس کی مد' : 'Tax / Fee'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'شرح' : 'Rate'}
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
                  <td dir="ltr" className={`px-4 py-3 align-top font-semibold tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                    {item.rate}%
                  </td>
                  <td dir="ltr" className={`px-4 py-3 align-top font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                    {formatPkr(item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/90 dark:bg-[#0A101D] border-t border-slate-200 dark:border-[#1B263B] font-bold">
              <tr>
                <td className={`px-4 py-3 text-slate-900 dark:text-white ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'کل سرکاری ٹیکسز اور فیس' : 'Total Taxes & Registration Fees'}
                </td>
                <td dir="ltr" className={`px-4 py-3 tabular-nums text-rose-600 dark:text-rose-400 ${isUr ? 'text-left' : 'text-right'}`}>
                  {result.totalTaxRate}%
                </td>
                <td dir="ltr" className={`px-4 py-3 tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                  {formatPkr(result.totalTaxes)}
                </td>
              </tr>
              <tr className="bg-emerald-50/80 dark:bg-emerald-950/30 border-t-2 border-emerald-500/40">
                <td colSpan={2} className={`px-4 py-3.5 text-base text-slate-900 dark:text-white ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'کل لاگت (پراپرٹی قیمت + ٹیکسز)' : 'Total Property Cost (Value + Taxes)'}
                </td>
                <td dir="ltr" className={`px-4 py-3.5 text-base sm:text-lg tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                  {formatPkr(result.totalCost)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Province-Wise Comparison Breakdown Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D]">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {isUr ? 'صوبہ وار بریک ڈاؤن اور موازنہ' : 'Province-Wise Tax Breakdown Comparison'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#0A101D] text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1B263B]">
              <tr>
                <th className={`px-4 py-3 ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'صوبہ' : 'Province'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'اسٹامپ ڈیوٹی' : 'Stamp Duty'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>CVT</th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'رجسٹریشن' : 'Registration'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'کل ٹیکسز' : 'Total Taxes'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'کل لاگت' : 'Total Cost'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1B263B]">
              {PROVINCE_TAX_RATES.map((prov) => {
                const isSelected = prov.id === provinceId;
                const pStamp = (propertyValue * prov.stampDutyRate) / 100;
                const pCvt = (propertyValue * prov.cvtRate) / 100;
                const pReg = (propertyValue * prov.registrationRate) / 100;
                const pTaxes = pStamp + pCvt + pReg;
                const pRate = prov.stampDutyRate + prov.cvtRate + prov.registrationRate;
                const pTotal = propertyValue + pTaxes;
                return (
                  <tr
                    key={prov.id}
                    onClick={() => setProvinceId(prov.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/75 dark:bg-emerald-950/30 text-emerald-950 dark:text-white'
                        : 'hover:bg-slate-50/70 dark:hover:bg-[#111827]/50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <td className={`px-4 py-3 font-bold whitespace-nowrap ${isUr ? 'text-right' : 'text-left'}`}>
                      {isUr ? prov.nameUr.split(' (')[0] : prov.nameEn}
                      {isSelected && (
                        <span className="ms-2 inline-block rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {isUr ? 'منتخب' : 'Selected'}
                        </span>
                      )}
                    </td>
                    <td dir="ltr" className={`px-4 py-3 tabular-nums whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                      {formatNum(pStamp)} <span className="text-xs text-slate-400">({prov.stampDutyRate}%)</span>
                    </td>
                    <td dir="ltr" className={`px-4 py-3 tabular-nums whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                      {formatNum(pCvt)} <span className="text-xs text-slate-400">({prov.cvtRate}%)</span>
                    </td>
                    <td dir="ltr" className={`px-4 py-3 tabular-nums whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                      {formatNum(pReg)} <span className="text-xs text-slate-400">({prov.registrationRate}%)</span>
                    </td>
                    <td dir="ltr" className={`px-4 py-3 font-semibold tabular-nums whitespace-nowrap text-rose-600 dark:text-rose-400 ${isUr ? 'text-left' : 'text-right'}`}>
                      {formatNum(pTaxes)} <span className="text-xs opacity-75">({pRate}%)</span>
                    </td>
                    <td dir="ltr" className={`px-4 py-3 font-bold tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-400 ${isUr ? 'text-left' : 'text-right'}`}>
                      {formatPkr(pTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Always-available Urdu explanation of every tax when UI is in English */}
      {!isUr && (
        <div
          lang="ur"
          dir="rtl"
          style={{ fontFamily: URDU_FONT_FAMILY }}
          className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 p-5 space-y-3 text-right"
        >
          <h3 className="text-base font-bold text-emerald-800 dark:text-emerald-300">
            اردو میں ہر ٹیکس کی وضاحت ({result.province.nameUr.split(' (')[0]})
          </h3>
          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 leading-8 list-disc list-inside">
            {result.items.map((item) => (
              <li key={item.key}>
                <strong className="text-slate-900 dark:text-white">
                  {item.labelUr} ({item.rate}%):
                </strong>{' '}
                {item.explanationUr}{' '}
                <span dir="ltr" className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  ({formatPkr(item.amount)})
                </span>
              </li>
            ))}
          </ul>
          <p className="pt-2 border-t border-emerald-200/70 dark:border-emerald-500/25 text-sm font-bold text-emerald-900 dark:text-emerald-200">
            {result.propertyType.nameUr} کی کل لاگت (قیمت + ٹیکسز):{' '}
            <span dir="ltr" className="tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatPkr(result.totalCost)}
            </span>
          </p>
        </div>
      )}

      {/* Disclaimer */}
      <StatusBanner variant="info">
        {isUr ? (
          <span>
            <strong>نوٹ:</strong> یہ کیلکولیٹر درج شدہ صوبائی شرحوں کی بنیاد پر 100% مقامی طور پر تخمینہ لگاتا ہے۔ پراپرٹی کی اصل رجسٹری سے پہلے DC ریٹ، FBR ویلیویشن اور فائلر/نان فائلر ود ہولڈنگ ٹیکس (236C/236K) کے لیے مقامی رجسٹرار آفس یا ایف بی آر سے تصدیق کریں۔
          </span>
        ) : (
          <span>
            <strong>Note:</strong> This estimate runs 100% locally using the specified provincial Stamp Duty, CVT, and Registration rates. For actual property transfers, always verify DC/FBR valuations and applicable filer/non-filer withholding taxes (236C/236K) with your local sub-registrar.
          </span>
        )}
      </StatusBanner>
    </div>
  );
}
