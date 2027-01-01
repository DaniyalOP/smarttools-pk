import { Download, Languages, RotateCcw, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { triggerBlobDownload } from '../../../utils/format';
import { StatusBanner } from '../../ui/StatusBanner';

export type FreelancePlatformId = 'fiverr' | 'upwork' | 'freelancer';

export interface PlatformOption {
  id: FreelancePlatformId;
  name: string;
  feeRate: number; // %
  noteEn: string;
  noteUr: string;
}

export const FREELANCE_PLATFORMS: PlatformOption[] = [
  {
    id: 'fiverr',
    name: 'Fiverr',
    feeRate: 20,
    noteEn: '20% service fee deducted from every order',
    noteUr: 'ہر آرڈر پر 20% سروس فیس کٹتی ہے',
  },
  {
    id: 'upwork',
    name: 'Upwork',
    feeRate: 10,
    noteEn: '10% freelancer service fee on contracts',
    noteUr: 'کانٹریکٹس پر 10% فری لانسر سروس فیس',
  },
  {
    id: 'freelancer',
    name: 'Freelancer.com',
    feeRate: 10,
    noteEn: '10% project fee on awarded jobs',
    noteUr: 'مکمل شدہ پروجیکٹس پر 10% فیس',
  },
];

export const FBR_EXPORT_TAX_RATE = 0.25; // 0.25% on IT exports

export interface FeeLineItem {
  key: 'platform' | 'payoneer' | 'fbr';
  labelEn: string;
  labelUr: string;
  rateLabel: string;
  usdAmount: number;
  pkrAmount: number;
  explanationEn: string;
  explanationUr: string;
}

export interface FreelancerProfitResult {
  platform: PlatformOption;
  grossUsd: number;
  usdToPkr: number;
  grossPkr: number;
  payoneerFeeRate: number;
  applyFbrTax: boolean;
  platformFeeUsd: number;
  platformFeePkr: number;
  afterPlatformUsd: number;
  payoneerFeeUsd: number;
  payoneerFeePkr: number;
  afterPayoneerUsd: number;
  grossReceivedPkr: number;
  fbrTaxUsd: number;
  fbrTaxPkr: number;
  totalDeductionsUsd: number;
  totalDeductionsPkr: number;
  finalUsd: number;
  finalPkr: number;
  netPercentage: number;
  fees: FeeLineItem[];
}

export function calculateFreelancerProfit(
  earningsUsdInput: number,
  usdToPkrInput: number,
  platformId: FreelancePlatformId,
  payoneerFeeRateInput: number,
  applyFbrTax: boolean,
): FreelancerProfitResult {
  const platform = FREELANCE_PLATFORMS.find((p) => p.id === platformId) ?? FREELANCE_PLATFORMS[0];
  const grossUsd = Math.max(0, Number.isFinite(earningsUsdInput) ? earningsUsdInput : 0);
  const usdToPkr = Math.max(0, Number.isFinite(usdToPkrInput) ? usdToPkrInput : 0);
  const payoneerFeeRate = Math.max(0, Math.min(20, Number.isFinite(payoneerFeeRateInput) ? payoneerFeeRateInput : 0));

  const grossPkr = grossUsd * usdToPkr;
  const platformFeeUsd = (grossUsd * platform.feeRate) / 100;
  const platformFeePkr = platformFeeUsd * usdToPkr;

  const afterPlatformUsd = grossUsd - platformFeeUsd;
  const payoneerFeeUsd = (afterPlatformUsd * payoneerFeeRate) / 100;
  const payoneerFeePkr = payoneerFeeUsd * usdToPkr;

  const afterPayoneerUsd = afterPlatformUsd - payoneerFeeUsd;
  const grossReceivedPkr = afterPayoneerUsd * usdToPkr;

  const fbrTaxUsd = applyFbrTax ? (afterPayoneerUsd * FBR_EXPORT_TAX_RATE) / 100 : 0;
  const fbrTaxPkr = applyFbrTax ? (grossReceivedPkr * FBR_EXPORT_TAX_RATE) / 100 : 0;

  const finalUsd = afterPayoneerUsd - fbrTaxUsd;
  const finalPkr = grossReceivedPkr - fbrTaxPkr;

  const totalDeductionsUsd = grossUsd - finalUsd;
  const totalDeductionsPkr = grossPkr - finalPkr;
  const netPercentage = grossPkr > 0 ? (finalPkr / grossPkr) * 100 : 0;

  const fees: FeeLineItem[] = [
    {
      key: 'platform',
      labelEn: `${platform.name} Platform Fee`,
      labelUr: `${platform.name} پلیٹ فارم فیس`,
      rateLabel: `${platform.feeRate}%`,
      usdAmount: platformFeeUsd,
      pkrAmount: platformFeePkr,
      explanationEn: `${platform.name} deducts a ${platform.feeRate}% commission from your gross order value before releasing funds.`,
      explanationUr: `${platform.name} رقم ریلیز کرنے سے پہلے آپ کی کل کمائی میں سے ${platform.feeRate}% کمیشن / سروس فیس کاٹتا ہے۔`,
    },
    {
      key: 'payoneer',
      labelEn: 'Payoneer Withdrawal Fee',
      labelUr: 'Payoneer نکالنے کی فیس',
      rateLabel: `${payoneerFeeRate}%`,
      usdAmount: payoneerFeeUsd,
      pkrAmount: payoneerFeePkr,
      explanationEn: 'Fee charged by Payoneer when withdrawing or converting USD earnings to your Pakistani bank account (typically 1%–2%).',
      explanationUr: 'Payoneer سے پاکستانی بینک اکاؤنٹ میں ڈالر نکالتے یا تبدیل کرتے وقت لاگو فیس (عام طور پر 1% سے 2%)۔',
    },
    {
      key: 'fbr',
      labelEn: 'FBR Export Tax (0.25%)',
      labelUr: 'FBR ایکسپورٹ ٹیکس (0.25%)',
      rateLabel: applyFbrTax ? `${FBR_EXPORT_TAX_RATE}%` : '0%',
      usdAmount: fbrTaxUsd,
      pkrAmount: fbrTaxPkr,
      explanationEn: applyFbrTax
        ? 'Final income tax at 0.25% on IT/software export remittances (applicable to PSEB-registered freelancers under Section 154A).'
        : 'Disabled right now. Enable if your bank deducts 0.25% final withholding tax on IT export remittances.',
      explanationUr: applyFbrTax
        ? 'آئی ٹی اور فری لانسنگ ایکسپورٹس پر 0.25% فائنل ٹیکس (PSEB رجسٹرڈ فری لانسرز کے لیے سیکشن 154A کے تحت)۔'
        : 'اس وقت بند ہے۔ اگر آپ کا بینک ایکسپورٹ آمدنی پر 0.25% ٹیکس کاٹتا ہے تو اوپر سے آن کریں۔',
    },
  ];

  return {
    platform,
    grossUsd,
    usdToPkr,
    grossPkr,
    payoneerFeeRate,
    applyFbrTax,
    platformFeeUsd,
    platformFeePkr,
    afterPlatformUsd,
    payoneerFeeUsd,
    payoneerFeePkr,
    afterPayoneerUsd,
    grossReceivedPkr,
    fbrTaxUsd,
    fbrTaxPkr,
    totalDeductionsUsd,
    totalDeductionsPkr,
    finalUsd,
    finalPkr,
    netPercentage,
    fees,
  };
}

const URDU_FONT_FAMILY =
  "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif";

const QUICK_USD = [100, 250, 500, 1000, 2000, 5000];
const QUICK_RATES = [275, 278, 280, 285];
const PAYONEER_PRESETS = [1, 1.5, 2];

function formatUsd(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPkr(val: number): string {
  return `PKR ${Math.round(val).toLocaleString('en-PK')}`;
}

function formatPkrExact(val: number): string {
  return `PKR ${val.toLocaleString('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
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

async function generateFreelancerPdf(result: FreelancerProfitResult, lang: 'en' | 'ur'): Promise<void> {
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
  ctx.font = `700 ${isUr ? 36 : 34}px ${sansFont}`;
  ctx.fillText(
    isUr ? 'فری لانسر منافع کیلکولیٹر پاکستان' : 'Freelancer Profit Calculator Pakistan',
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

  // Green Final Amount Result Box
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
    isUr ? 'آپ کی حتمی رقم (Final Amount in PKR)' : 'Final Net Earnings (PKR)',
    isUr ? width - margin - 36 : margin + 36,
    heroY + 56,
  );

  ctx.direction = 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#065f46';
  ctx.font = `800 56px ${numFont}`;
  ctx.fillText(
    formatPkr(result.finalPkr),
    isUr ? width - margin - 36 : margin + 36,
    heroY + 130,
  );

  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'left' : 'right';
  ctx.fillStyle = '#047857';
  ctx.font = `600 20px ${sansFont}`;
  ctx.fillText(
    isUr ? 'ڈالر میں خالص رقم' : 'Net USD Equivalent',
    isUr ? margin + 36 : width - margin - 36,
    heroY + 76,
  );
  ctx.direction = 'ltr';
  ctx.font = `700 32px ${numFont}`;
  ctx.fillStyle = '#065f46';
  ctx.fillText(
    `${formatUsd(result.finalUsd)} (${result.netPercentage.toFixed(1)}%)`,
    isUr ? margin + 36 : width - margin - 36,
    heroY + 128,
  );

  // Meta Cards (3 cols)
  const cardsY = 460;
  const gap = 22;
  const cardW = (contentWidth - gap * 2) / 3;
  const cardH = 112;
  const metaCards = [
    {
      label: isUr ? 'پلیٹ فارم' : 'Platform',
      value: `${result.platform.name} (${result.platform.feeRate}%)`,
    },
    {
      label: isUr ? 'کل کمائی (USD)' : 'Gross Earnings (USD)',
      value: formatUsd(result.grossUsd),
    },
    {
      label: isUr ? 'ڈالر ریٹ (PKR)' : 'USD to PKR Rate',
      value: `Rs. ${result.usdToPkr.toFixed(2)}`,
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

    ctx.direction = 'ltr';
    ctx.textAlign = isUr ? 'right' : 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 26px ${numFont}`;
    ctx.fillText(c.value, isUr ? x + cardW - 22 : x + 22, cardsY + 84);
  });

  // Breakdown Table
  const tableTitleY = 632;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 27px ${sansFont}`;
  ctx.fillText(
    isUr ? 'مکمل فیس اور ٹیکس بریک ڈاؤن' : 'Complete Earnings & Fee Breakdown',
    anchorX,
    tableTitleY,
  );

  const tableY = 660;
  const headerH = 54;
  const rowH = 82;
  const cw = [500, 150, 196, 250]; // sum 1096
  const headers = isUr
    ? ['مد / فیس', 'شرح', 'رقم (USD)', 'رقم (PKR)']
    : ['Item / Deduction', 'Rate', 'USD', 'PKR'];

  roundRect(ctx, margin, tableY, contentWidth, headerH, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 19px ${sansFont}`;
  if (isUr) {
    let cur = width - margin;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'right' : 'left';
      ctx.fillText(h, i === 0 ? cur - 20 : cur - cw[i] + 20, tableY + 34);
      cur -= cw[i];
    });
  } else {
    let cur = margin;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillText(h, i === 0 ? cur + 20 : cur + cw[i] - 20, tableY + 34);
      cur += cw[i];
    });
  }

  const allRows = [
    {
      label: isUr ? 'کل آرڈر کمائی (Gross Earnings)' : 'Gross Order Earnings',
      sub: isUr ? 'فیس کٹنے سے پہلے کل رقم' : 'Original amount before deductions',
      rate: '100%',
      usd: formatUsd(result.grossUsd),
      pkr: formatPkr(result.grossPkr),
      isNeg: false,
    },
    ...result.fees.map((f) => ({
      label: isUr ? f.labelUr : f.labelEn,
      sub: (isUr ? f.explanationUr : f.explanationEn).slice(0, 68),
      rate: f.rateLabel,
      usd: f.usdAmount > 0 ? `-${formatUsd(f.usdAmount)}` : '$0.00',
      pkr: f.pkrAmount > 0 ? `-${formatPkr(f.pkrAmount)}` : 'PKR 0',
      isNeg: f.pkrAmount > 0,
    })),
  ];

  allRows.forEach((row, idx) => {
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
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 20px ${sansFont}`;
      ctx.fillText(row.label, width - margin - 20, ry + 34);
      ctx.fillStyle = '#64748b';
      ctx.font = `400 14px ${sansFont}`;
      ctx.fillText(row.sub, width - margin - 20, ry + 64);

      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#334155';
      ctx.font = `600 19px ${numFont}`;
      ctx.fillText(row.rate, width - margin - cw[0] - cw[1] + 20, ry + 48);
      ctx.fillStyle = row.isNeg ? '#be123c' : '#0f172a';
      ctx.fillText(row.usd, width - margin - cw[0] - cw[1] - cw[2] + 20, ry + 48);
      ctx.font = `700 20px ${numFont}`;
      ctx.fillText(row.pkr, margin + 20, ry + 48);
    } else {
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 20px ${numFont}`;
      ctx.fillText(row.label, margin + 20, ry + 34);
      ctx.fillStyle = '#64748b';
      ctx.font = `400 14px ${numFont}`;
      ctx.fillText(row.sub, margin + 20, ry + 64);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = `600 19px ${numFont}`;
      ctx.fillText(row.rate, margin + cw[0] + cw[1] - 20, ry + 48);
      ctx.fillStyle = row.isNeg ? '#be123c' : '#0f172a';
      ctx.fillText(row.usd, margin + cw[0] + cw[1] + cw[2] - 20, ry + 48);
      ctx.font = `700 20px ${numFont}`;
      ctx.fillText(row.pkr, width - margin - 20, ry + 48);
    }
  });

  // Total Row
  const totalY = tableY + headerH + allRows.length * rowH;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(margin, totalY, contentWidth, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 22px ${sansFont}`;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillText(
    isUr ? 'آپ کی خالص رقم (Final Amount)' : 'Final Net Amount Received',
    isUr ? width - margin - 20 : margin + 20,
    totalY + 42,
  );
  ctx.direction = 'ltr';
  ctx.textAlign = isUr ? 'left' : 'right';
  ctx.fillStyle = '#34d399';
  ctx.font = `800 26px ${numFont}`;
  ctx.fillText(formatPkr(result.finalPkr), isUr ? margin + 20 : width - margin - 20, totalY + 42);

  // Platform Comparison
  const compTitleY = 1140;
  ctx.direction = isUr ? 'rtl' : 'ltr';
  ctx.textAlign = isUr ? 'right' : 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 25px ${sansFont}`;
  ctx.fillText(
    isUr ? 'پلیٹ فارم موازنہ (ایک ہی کمائی پر)' : 'Platform Comparison (Same USD Earnings)',
    anchorX,
    compTitleY,
  );

  const compY = 1168;
  const ch = 48;
  const cr = 58;
  const ccw = [310, 190, 290, 306]; // sum 1096
  const cHdr = isUr
    ? ['پلیٹ فارم', 'فیس', 'کٹوتی (PKR)', 'آپ کو ملیں گے (PKR)']
    : ['Platform', 'Fee', 'Total Deductions', 'Final Amount (PKR)'];

  roundRect(ctx, margin, compY, contentWidth, ch, 8);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 17px ${sansFont}`;
  if (isUr) {
    let cur = width - margin;
    cHdr.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'right' : 'left';
      ctx.fillText(h, i === 0 ? cur - 16 : cur - ccw[i] + 16, compY + 31);
      cur -= ccw[i];
    });
  } else {
    let cur = margin;
    cHdr.forEach((h, i) => {
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillText(h, i === 0 ? cur + 16 : cur + ccw[i] - 16, compY + 31);
      cur += ccw[i];
    });
  }

  FREELANCE_PLATFORMS.forEach((p, idx) => {
    const ry = compY + ch + idx * cr;
    const isSelected = p.id === result.platform.id;
    const calcP = calculateFreelancerProfit(
      result.grossUsd,
      result.usdToPkr,
      p.id,
      result.payoneerFeeRate,
      result.applyFbrTax,
    );

    ctx.fillStyle = isSelected ? '#ecfdf5' : idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(margin, ry, contentWidth, cr);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, ry + cr);
    ctx.lineTo(width - margin, ry + cr);
    ctx.stroke();

    const vals = [p.name, `${p.feeRate}%`, `-${formatPkr(calcP.totalDeductionsPkr)}`, formatPkr(calcP.finalPkr)];
    if (isUr) {
      let cur = width - margin;
      vals.forEach((v, i) => {
        ctx.direction = 'ltr';
        ctx.textAlign = i === 0 ? 'right' : 'left';
        ctx.fillStyle = i === 3 ? '#065f46' : i === 2 ? '#be123c' : '#0f172a';
        ctx.font = `${isSelected || i === 3 ? '700' : '500'} 18px ${numFont}`;
        ctx.fillText(v, i === 0 ? cur - 16 : cur - ccw[i] + 16, ry + 36);
        cur -= ccw[i];
      });
    } else {
      let cur = margin;
      vals.forEach((v, i) => {
        ctx.direction = 'ltr';
        ctx.textAlign = i === 0 ? 'left' : 'right';
        ctx.fillStyle = i === 3 ? '#065f46' : i === 2 ? '#be123c' : '#0f172a';
        ctx.font = `${isSelected || i === 3 ? '700' : '500'} 18px ${numFont}`;
        ctx.fillText(v, i === 0 ? cur + 16 : cur + ccw[i] - 16, ry + 36);
        cur += ccw[i];
      });
    }
  });

  // Disclaimer Box
  const noteY = 1430;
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
      ? 'یہ حساب آپ کے درج کردہ ڈالر ریٹ، Payoneer فیس اور FBR ٹیکس پر مبنی تخمینہ ہے۔ بینک سپریڈ اور اصل ریٹ مختلف ہو سکتا ہے۔'
      : 'Estimate based on your entered USD/PKR rate, Payoneer fee, and FBR tax setting. Actual bank exchange rates may vary.',
    isUr ? width - margin - 24 : margin + 24,
    noteY + 84,
  );

  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 18px ${numFont}`;
  ctx.fillText('SmartTools PK — Free Online Finance & Utility Tools | https://smarttools-pk-n1a7.vercel.app', width / 2, 1690);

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
    `freelancer-profit-${result.platform.id}-${Math.round(result.grossUsd)}usd.pdf`,
  );
}

const inputCls =
  'h-12 w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-4 text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition';

export default function FreelancerProfitCalculatorTool() {
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [platformId, setPlatformId] = useState<FreelancePlatformId>('fiverr');
  const [usdInput, setUsdInput] = useState<string>('500');
  const [rateInput, setRateInput] = useState<string>('278');
  const [payoneerFeeInput, setPayoneerFeeInput] = useState<string>('2');
  const [applyFbrTax, setApplyFbrTax] = useState<boolean>(true);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const isUr = lang === 'ur';
  const earningsUsd = Math.max(0, parseFloat(usdInput) || 0);
  const usdToPkr = Math.max(0, parseFloat(rateInput) || 0);
  const payoneerFee = Math.max(0, Math.min(20, parseFloat(payoneerFeeInput) || 0));

  const result = useMemo(
    () => calculateFreelancerProfit(earningsUsd, usdToPkr, platformId, payoneerFee, applyFbrTax),
    [earningsUsd, usdToPkr, platformId, payoneerFee, applyFbrTax],
  );

  const handleReset = () => {
    setUsdInput('');
    setRateInput('278');
    setPayoneerFeeInput('2');
    setPlatformId('fiverr');
    setApplyFbrTax(true);
    setPdfError(null);
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    setPdfError(null);
    try {
      await generateFreelancerPdf(result, lang);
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

      {/* Inputs Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Platform Selector */}
        <div className="lg:col-span-12 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {isUr ? 'پلیٹ فارم منتخب کریں (Select Platform)' : 'Select Freelance Platform'}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {FREELANCE_PLATFORMS.map((p) => {
              const active = platformId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlatformId(p.id)}
                  className={`rounded-xl border p-3.5 text-start transition-all cursor-pointer ${
                    active
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/35 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] hover:border-emerald-400/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      dir="ltr"
                      className={`text-sm font-bold ${
                        active ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {p.name}
                    </span>
                    <span
                      dir="ltr"
                      className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-md ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200/80 dark:bg-[#1B263B] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {p.feeRate}% fee
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {isUr ? p.noteUr : p.noteEn}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* USD Earnings & Exchange Rate */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-5">
          <div className="space-y-2">
            <label htmlFor="freelance-usd-input" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isUr ? 'کمائی ڈالر میں (Earnings in USD)' : 'Earnings in USD'}
            </label>
            <div className="relative">
              <span dir="ltr" className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 text-sm font-bold text-slate-400">
                $
              </span>
              <input
                id="freelance-usd-input"
                type="number"
                inputMode="decimal"
                min={0}
                step={10}
                dir="ltr"
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
                placeholder="e.g. 500"
                className={`${inputCls} pl-9 text-left`}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1" dir="ltr">
              {QUICK_USD.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setUsdInput(String(q))}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    earningsUsd === q
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                  }`}
                >
                  ${q.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="freelance-rate-input" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isUr ? 'ڈالر ریٹ (USD to PKR)' : 'Dollar Exchange Rate (USD to PKR)'}
            </label>
            <div className="relative">
              <span dir="ltr" className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 text-xs font-bold text-slate-400">
                PKR
              </span>
              <input
                id="freelance-rate-input"
                type="number"
                inputMode="decimal"
                min={0}
                step={0.5}
                dir="ltr"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                placeholder="e.g. 278"
                className={`${inputCls} pl-12 text-left`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isUr ? 'فوری ریٹ:' : 'Quick rate:'}
              </span>
              {QUICK_RATES.map((r) => (
                <button
                  key={r}
                  type="button"
                  dir="ltr"
                  onClick={() => setRateInput(String(r))}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    usdToPkr === r
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Payoneer Fee & FBR Export Tax */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 space-y-5">
          <div className="space-y-2">
            <label htmlFor="freelance-payoneer-input" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isUr ? 'Payoneer فیس (%) — عموماً 1% سے 2%' : 'Payoneer Withdrawal Fee (%) — typically 1%–2%'}
            </label>
            <div className="relative">
              <input
                id="freelance-payoneer-input"
                type="number"
                inputMode="decimal"
                min={0}
                max={20}
                step={0.1}
                dir="ltr"
                value={payoneerFeeInput}
                onChange={(e) => setPayoneerFeeInput(e.target.value)}
                className={`${inputCls} pr-10 text-left`}
              />
              <span dir="ltr" className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-4 text-sm font-bold text-slate-400">
                %
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1" dir="ltr">
              {PAYONEER_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setPayoneerFeeInput(String(pct))}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    payoneerFee === pct
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                  }`}
                >
                  {pct}%
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPayoneerFeeInput('0')}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  payoneerFee === 0
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                }`}
              >
                0% (No fee)
              </button>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-3.5 cursor-pointer hover:border-emerald-400/60 transition-colors">
            <input
              type="checkbox"
              checked={applyFbrTax}
              onChange={(e) => setApplyFbrTax(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="space-y-0.5">
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                {isUr ? 'FBR ایکسپورٹ ٹیکس (0.25%) لاگو کریں' : 'Apply FBR Export Tax (0.25%)'}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {isUr
                  ? 'PSEB رجسٹرڈ آئی ٹی فری لانسرز کے لیے برآمدی ترسیلات پر 0.25% فائنل ٹیکس۔'
                  : 'Applicable final tax rate (0.25%) on IT export remittances for PSEB-registered freelancers.'}
              </span>
            </span>
          </label>
        </div>
      </div>

      {/* Prominent Green Final Amount Result Box */}
      <div className="grid gap-4 md:grid-cols-12">
        <div className="md:col-span-6 rounded-2xl border-2 border-emerald-500 bg-gradient-to-br from-emerald-50 to-green-100/70 dark:from-emerald-950/70 dark:to-green-950/40 p-5 sm:p-6 shadow-sm shadow-emerald-500/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              <Wallet className="w-4 h-4" aria-hidden="true" />
              {isUr ? 'آپ کی حتمی رقم (Final Amount)' : 'Final Amount in PKR'}
            </span>
            <span dir="ltr" className="text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {result.netPercentage.toFixed(1)}% kept
            </span>
          </div>
          <p
            dir="ltr"
            className={`text-3xl sm:text-4xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums ${
              isUr ? 'text-right' : 'text-left'
            }`}
          >
            {formatPkr(result.finalPkr)}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-emerald-500/30 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
            <span>{isUr ? 'ڈالر میں خالص بچت:' : 'Net USD after all deductions:'}</span>
            <strong dir="ltr" className="font-bold tabular-nums">
              {formatUsd(result.finalUsd)}
            </strong>
          </div>
        </div>

        <div className="md:col-span-3 rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 flex flex-col justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
            {isUr ? 'کل آرڈر رقم' : 'Gross Earnings'}
          </span>
          <p dir="ltr" className={`text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            {formatPkrExact(result.grossPkr)}
          </p>
          <span dir="ltr" className={`text-xs text-slate-500 dark:text-slate-400 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            {formatUsd(result.grossUsd)} × {result.usdToPkr}
          </span>
        </div>

        <div className="md:col-span-3 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/20 p-5 flex flex-col justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300">
            {isUr ? 'کل کٹوتیاں' : 'Total Deductions'}
          </span>
          <p dir="ltr" className={`text-2xl font-extrabold text-rose-700 dark:text-rose-400 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            -{formatPkr(result.totalDeductionsPkr)}
          </p>
          <span dir="ltr" className={`text-xs text-rose-600/80 dark:text-rose-300/80 tabular-nums ${isUr ? 'text-right' : 'text-left'}`}>
            -{formatUsd(result.totalDeductionsUsd)}
          </span>
        </div>
      </div>

      {/* Complete Fee Breakdown Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D]">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {isUr ? 'مکمل کمائی اور فیس بریک ڈاؤن' : 'Complete Earnings & Fee Breakdown'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#0A101D] text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1B263B]">
              <tr>
                <th className={`px-4 py-3 ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'مد / فیس' : 'Item / Fee'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'شرح' : 'Rate'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>USD</th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>PKR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1B263B]">
              <tr className="bg-slate-50/40 dark:bg-[#0A101D]/40">
                <td className={`px-4 py-3 font-semibold text-slate-900 dark:text-white ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'کل آرڈر کمائی (Gross Earnings)' : 'Gross Order Earnings'}
                </td>
                <td dir="ltr" className={`px-4 py-3 tabular-nums text-slate-500 ${isUr ? 'text-left' : 'text-right'}`}>
                  100%
                </td>
                <td dir="ltr" className={`px-4 py-3 font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                  {formatUsd(result.grossUsd)}
                </td>
                <td dir="ltr" className={`px-4 py-3 font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                  {formatPkr(result.grossPkr)}
                </td>
              </tr>
              {result.fees.map((fee) => (
                <tr key={fee.key} className="hover:bg-slate-50/60 dark:hover:bg-[#111827]/50">
                  <td className={`px-4 py-3 align-top ${isUr ? 'text-right' : 'text-left'}`}>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {isUr ? fee.labelUr : fee.labelEn}
                    </p>
                    <p className={`mt-0.5 text-xs text-slate-500 dark:text-slate-400 ${isUr ? 'leading-6' : ''}`}>
                      {isUr ? fee.explanationUr : fee.explanationEn}
                    </p>
                  </td>
                  <td dir="ltr" className={`px-4 py-3 align-top tabular-nums font-semibold text-slate-600 dark:text-slate-300 ${isUr ? 'text-left' : 'text-right'}`}>
                    {fee.rateLabel}
                  </td>
                  <td dir="ltr" className={`px-4 py-3 align-top tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                    {fee.usdAmount > 0 ? `-${formatUsd(fee.usdAmount)}` : '$0.00'}
                  </td>
                  <td dir="ltr" className={`px-4 py-3 align-top font-bold tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                    {fee.pkrAmount > 0 ? `-${formatPkr(fee.pkrAmount)}` : 'PKR 0'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-emerald-50/80 dark:bg-emerald-950/30 border-t-2 border-emerald-500/40 font-bold">
              <tr>
                <td colSpan={2} className={`px-4 py-3.5 text-base text-slate-900 dark:text-white ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'آپ کو ملنے والی حتمی رقم (Final Amount)' : 'Final Amount You Receive'}
                </td>
                <td dir="ltr" className={`px-4 py-3.5 text-base tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                  {formatUsd(result.finalUsd)}
                </td>
                <td dir="ltr" className={`px-4 py-3.5 text-base sm:text-lg tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                  {formatPkr(result.finalPkr)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Platform Comparison Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D]">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {isUr ? 'پلیٹ فارمز کا موازنہ (Fiverr بمقابلہ Upwork بمقابلہ Freelancer)' : 'Platform Comparison (Same USD Earnings)'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#0A101D] text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1B263B]">
              <tr>
                <th className={`px-4 py-3 ${isUr ? 'text-right' : 'text-left'}`}>
                  {isUr ? 'پلیٹ فارم' : 'Platform'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'پلیٹ فارم فیس' : 'Platform Fee'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'کل کٹوتیاں' : 'Total Deductions'}
                </th>
                <th className={`px-4 py-3 ${isUr ? 'text-left' : 'text-right'}`}>
                  {isUr ? 'حتمی رقم (PKR)' : 'Final Amount (PKR)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1B263B]">
              {FREELANCE_PLATFORMS.map((p) => {
                const isSelected = p.id === platformId;
                const cmp = calculateFreelancerProfit(earningsUsd, usdToPkr, p.id, payoneerFee, applyFbrTax);
                return (
                  <tr
                    key={p.id}
                    onClick={() => setPlatformId(p.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/75 dark:bg-emerald-950/30 text-emerald-950 dark:text-white'
                        : 'hover:bg-slate-50/70 dark:hover:bg-[#111827]/50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <td className={`px-4 py-3 font-bold whitespace-nowrap ${isUr ? 'text-right' : 'text-left'}`}>
                      <span dir="ltr">{p.name}</span>
                      {isSelected && (
                        <span className="ms-2 inline-block rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {isUr ? 'منتخب' : 'Selected'}
                        </span>
                      )}
                    </td>
                    <td dir="ltr" className={`px-4 py-3 tabular-nums whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                      {p.feeRate}% ({formatUsd(cmp.platformFeeUsd)})
                    </td>
                    <td dir="ltr" className={`px-4 py-3 font-semibold tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                      -{formatPkr(cmp.totalDeductionsPkr)}
                    </td>
                    <td dir="ltr" className={`px-4 py-3 font-bold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap ${isUr ? 'text-left' : 'text-right'}`}>
                      {formatPkr(cmp.finalPkr)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Always-available Urdu explanation of every fee when UI is in English */}
      {!isUr && (
        <div
          lang="ur"
          dir="rtl"
          style={{ fontFamily: URDU_FONT_FAMILY }}
          className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 p-5 space-y-3 text-right"
        >
          <h3 className="text-base font-bold text-emerald-800 dark:text-emerald-300">
            اردو میں ہر فیس کی وضاحت
          </h3>
          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 leading-8 list-disc list-inside">
            {result.fees.map((fee) => (
              <li key={fee.key}>
                <strong className="text-slate-900 dark:text-white">
                  {fee.labelUr} ({fee.rateLabel}):
                </strong>{' '}
                {fee.explanationUr}{' '}
                <span dir="ltr" className="font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
                  ({fee.pkrAmount > 0 ? `-${formatPkr(fee.pkrAmount)}` : 'PKR 0'})
                </span>
              </li>
            ))}
          </ul>
          <p className="pt-2 border-t border-emerald-200/70 dark:border-emerald-500/25 text-sm font-bold text-emerald-900 dark:text-emerald-200">
            تمام فیس اور ٹیکس کٹنے کے بعد آپ کی حتمی رقم:{' '}
            <span dir="ltr" className="tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatPkr(result.finalPkr)} ({formatUsd(result.finalUsd)})
            </span>
          </p>
        </div>
      )}

      {/* Disclaimer */}
      <StatusBanner variant="info">
        {isUr ? (
          <span>
            <strong>نوٹ:</strong> یہ حساب 100% مقامی طور پر آپ کے براؤزر میں چلتا ہے۔ اصل رقم آپ کے بینک کے USD/PKR تبادلہ ریٹ، Payoneer فیس اور FBR/PSEB کی رجسٹریشن حیثیت کے مطابق مختلف ہو سکتی ہے۔
          </span>
        ) : (
          <span>
            <strong>Note:</strong> Calculations run 100% locally in your browser. Actual PKR payouts depend on your bank&apos;s USD/PKR exchange spread, Payoneer tier, and PSEB/FBR filer status (0.25% vs 1% export WHT).
          </span>
        )}
      </StatusBanner>
    </div>
  );
}
