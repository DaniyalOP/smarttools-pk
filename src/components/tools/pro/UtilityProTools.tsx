import JSZip from 'jszip';
import { Copy, Download, ExternalLink, MessageCircle } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { triggerBlobDownload } from '../../../utils/format';
import { canvasToBlob, loadImageFromFile } from '../../../utils/imageUtils';
import { FileDropzone } from '../../ui/FileDropzone';
import { StatusBanner } from '../../ui/StatusBanner';

const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] hover:bg-slate-50 dark:hover:bg-[#19212C] disabled:opacity-50 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';
const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#0B0F14] px-3 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none';

// ============================================================================
// 1. Salary Tax (PK) & Zakat Calculator
// ============================================================================
function calcPakistanSalariedTax(annualIncome: number): number {
  // Reference salaried slabs (verify official updates on FBR website each fiscal year)
  if (annualIncome <= 600000) return 0;
  if (annualIncome <= 1200000) return (annualIncome - 600000) * 0.05;
  if (annualIncome <= 2200000) return 30000 + (annualIncome - 1200000) * 0.15;
  if (annualIncome <= 3200000) return 180000 + (annualIncome - 2200000) * 0.25;
  if (annualIncome <= 4100000) return 430000 + (annualIncome - 3200000) * 0.30;
  return 700000 + (annualIncome - 4100000) * 0.35;
}

export function SalaryZakatCalculatorTool() {
  const [tab, setTab] = useState<'salary' | 'zakat'>('salary');
  const [monthlySalary, setMonthlySalary] = useState(150000);

  // Zakat inputs (PKR)
  const [cash, setCash] = useState(200000);
  const [goldTola, setGoldTola] = useState(0);
  const [goldRatePerTola, setGoldRatePerTola] = useState(280000);
  const [silverTola, setSilverTola] = useState(0);
  const [silverRatePerTola, setSilverRatePerTola] = useState(3200);
  const [investments, setInvestments] = useState(0);
  const [liabilities, setLiabilities] = useState(0);
  const [nisabBasis, setNisabBasis] = useState<'silver' | 'gold'>('silver');

  const annualIncome = Math.max(0, monthlySalary) * 12;
  const annualTax = calcPakistanSalariedTax(annualIncome);
  const monthlyTax = annualTax / 12;
  const monthlyNet = Math.max(0, monthlySalary - monthlyTax);
  const effectivePct = annualIncome > 0 ? (annualTax / annualIncome) * 100 : 0;

  const goldVal = Math.max(0, goldTola) * Math.max(0, goldRatePerTola);
  const silverVal = Math.max(0, silverTola) * Math.max(0, silverRatePerTola);
  const totalAssets = Math.max(0, cash) + goldVal + silverVal + Math.max(0, investments);
  const netWealth = Math.max(0, totalAssets - Math.max(0, liabilities));
  const nisabThreshold = nisabBasis === 'silver' ? 52.5 * Math.max(0, silverRatePerTola) : 7.5 * Math.max(0, goldRatePerTola);
  const isEligible = netWealth >= nisabThreshold && nisabThreshold > 0;
  const zakatDue = isEligible ? netWealth * 0.025 : 0;

  const fmt = (n: number) => `PKR ${Math.round(n).toLocaleString('en-US')}`;

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#222B38] p-1 bg-slate-50 dark:bg-[#0B0F14]">
        <button type="button" onClick={() => setTab('salary')} className={`px-4 py-2 rounded-md text-sm font-medium cursor-pointer ${tab === 'salary' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
          Pakistan Salary Tax
        </button>
        <button type="button" onClick={() => setTab('zakat')} className={`px-4 py-2 rounded-md text-sm font-medium cursor-pointer ${tab === 'zakat' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
          Zakat Calculator (2.5%)
        </button>
      </div>

      {tab === 'salary' ? (
        <div className="space-y-5">
          <div className="max-w-sm">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Monthly Gross Salary (PKR)</label>
            <input type="number" min={0} step={5000} value={monthlySalary} onChange={(e) => setMonthlySalary(Number(e.target.value))} className={`${inputCls} mt-1.5 text-base font-semibold`} />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5">
              <div className="text-xs text-slate-500">Monthly Take-Home</div>
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">{fmt(monthlyNet)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5">
              <div className="text-xs text-slate-500">Monthly Income Tax</div>
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1">{fmt(monthlyTax)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5">
              <div className="text-xs text-slate-500">Annual Income Tax</div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">{fmt(annualTax)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5">
              <div className="text-xs text-slate-500">Effective Tax Rate</div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">{effectivePct.toFixed(2)}%</div>
            </div>
          </div>

          <div className="h-3 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-[#222B38] flex">
            <div className="bg-emerald-500 h-full transition-all" style={{ width: `${Math.max(0, 100 - effectivePct)}%` }} />
            <div className="bg-amber-500 h-full transition-all" style={{ width: `${Math.min(100, effectivePct)}%` }} />
          </div>

          <StatusBanner variant="info">
            Reference estimate using Pakistan salaried tax slabs (5%–35% above PKR 600,000/year). Always verify final filing numbers with the latest official FBR Finance Act.
          </StatusBanner>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-slate-500">Cash & Bank Balance (PKR)</label>
              <input type="number" min={0} value={cash} onChange={(e) => setCash(Number(e.target.value))} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500">Gold Owned (Tola)</label>
              <input type="number" min={0} step={0.1} value={goldTola} onChange={(e) => setGoldTola(Number(e.target.value))} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500">Gold Rate / Tola (PKR)</label>
              <input type="number" min={0} value={goldRatePerTola} onChange={(e) => setGoldRatePerTola(Number(e.target.value))} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500">Silver Owned (Tola)</label>
              <input type="number" min={0} step={0.5} value={silverTola} onChange={(e) => setSilverTola(Number(e.target.value))} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500">Silver Rate / Tola (PKR)</label>
              <input type="number" min={0} value={silverRatePerTola} onChange={(e) => setSilverRatePerTola(Number(e.target.value))} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500">Shares / Business Stock (PKR)</label>
              <input type="number" min={0} value={investments} onChange={(e) => setInvestments(Number(e.target.value))} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500">Debts / Liabilities (PKR)</label>
              <input type="number" min={0} value={liabilities} onChange={(e) => setLiabilities(Number(e.target.value))} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500">Nisab Threshold Basis</label>
              <select value={nisabBasis} onChange={(e) => setNisabBasis(e.target.value as 'silver' | 'gold')} className={`${inputCls} mt-1`}>
                <option value="silver">Silver (52.5 Tola — recommended)</option>
                <option value="gold">Gold (7.5 Tola)</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5">
              <div className="text-xs text-slate-500">Net Zakatable Wealth</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">{fmt(netWealth)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5">
              <div className="text-xs text-slate-500">Nisab Threshold ({nisabBasis})</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">{fmt(nisabThreshold)}</div>
            </div>
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-5">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Zakat Payable (2.5%)</div>
              <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">{fmt(zakatDue)}</div>
            </div>
          </div>

          <p className="text-xs text-slate-500">Enter today&apos;s local Gold/Silver rate per tola for exact Nisab comparison. Consult a qualified scholar for edge cases.</p>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. Loan / EMI & Markup Calculator
// ============================================================================
export function LoanEmiCalculatorTool() {
  const [principal, setPrincipal] = useState(1500000);
  const [annualRate, setAnnualRate] = useState(18);
  const [months, setMonths] = useState(36);

  const calc = useMemo(() => {
    const P = Math.max(0, principal);
    const n = Math.max(1, Math.round(months));
    const r = Math.max(0, annualRate) / 100 / 12;
    const emi = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPayment = emi * n;
    const totalInterest = Math.max(0, totalPayment - P);

    const schedule: Array<{ month: number; payment: number; principal: number; interest: number; balance: number }> = [];
    let balance = P;
    for (let i = 1; i <= n; i++) {
      const interest = balance * r;
      const prin = Math.min(balance, emi - interest);
      balance = Math.max(0, balance - prin);
      schedule.push({ month: i, payment: emi, principal: prin, interest, balance });
    }
    return { emi, totalPayment, totalInterest, schedule };
  }, [principal, annualRate, months]);

  const exportCsv = () => {
    const lines = ['Month,Payment,Principal,Interest,Remaining Balance'];
    for (const row of calc.schedule) {
      lines.push(`${row.month},${row.payment.toFixed(2)},${row.principal.toFixed(2)},${row.interest.toFixed(2)},${row.balance.toFixed(2)}`);
    }
    triggerBlobDownload(new Blob([lines.join('\n')], { type: 'text/csv' }), 'emi-schedule.csv');
  };

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <label className="text-xs text-slate-500">Loan Amount</label>
          <input type="number" min={0} step={10000} value={principal} onChange={(e) => setPrincipal(Number(e.target.value))} className={`${inputCls} mt-1`} />
        </div>
        <div>
          <label className="text-xs text-slate-500">Annual Markup / Interest (%)</label>
          <input type="number" min={0} max={100} step={0.5} value={annualRate} onChange={(e) => setAnnualRate(Number(e.target.value))} className={`${inputCls} mt-1`} />
        </div>
        <div>
          <label className="text-xs text-slate-500">Tenure (Months)</label>
          <input type="number" min={1} max={360} value={months} onChange={(e) => setMonths(Number(e.target.value))} className={`${inputCls} mt-1`} />
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-5">
          <div className="text-xs text-emerald-700 dark:text-emerald-300">Monthly Installment (EMI)</div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">{Math.round(calc.emi).toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5">
          <div className="text-xs text-slate-500">Total Markup / Interest</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1">{Math.round(calc.totalInterest).toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5">
          <div className="text-xs text-slate-500">Total Amount Payable</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">{Math.round(calc.totalPayment).toLocaleString()}</div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Amortization Schedule (First 12 Months Shown)</h3>
        <button type="button" onClick={exportCsv} className={btnSecondary}>
          <Download className="w-4 h-4" /> Download Full CSV
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#222B38]">
        <table className="w-full text-xs text-right">
          <thead className="bg-slate-50 dark:bg-[#11161D] text-slate-500">
            <tr>
              <th className="py-2.5 px-3 text-left">Month</th>
              <th className="py-2.5 px-3">Payment</th>
              <th className="py-2.5 px-3">Principal</th>
              <th className="py-2.5 px-3">Interest</th>
              <th className="py-2.5 px-3">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-[#222B38] tabular-nums">
            {calc.schedule.slice(0, 12).map((row) => (
              <tr key={row.month} className="bg-white dark:bg-[#0D1117]">
                <td className="py-2 px-3 text-left font-medium">{row.month}</td>
                <td className="py-2 px-3">{Math.round(row.payment).toLocaleString()}</td>
                <td className="py-2 px-3 text-emerald-600 dark:text-emerald-400">{Math.round(row.principal).toLocaleString()}</td>
                <td className="py-2 px-3 text-amber-600 dark:text-amber-400">{Math.round(row.interest).toLocaleString()}</td>
                <td className="py-2 px-3">{Math.round(row.balance).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// 3. WhatsApp Direct Chat & QR Link Generator
// ============================================================================
export function WhatsAppLinkGeneratorTool() {
  const [countryCode, setCountryCode] = useState('92');
  const [phone, setPhone] = useState('3001234567');
  const [message, setMessage] = useState('Assalam-o-Alaikum! I want to ask about your service.');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const cleanedNumber = `${countryCode}${phone}`.replace(/[^\d]/g, '').replace(/^920/, '92');
  const waUrl = cleanedNumber ? `https://wa.me/${cleanedNumber}${message.trim() ? `?text=${encodeURIComponent(message.trim())}` : ''}` : '';

  useEffect(() => {
    if (!waUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(waUrl, { width: 320, margin: 2, color: { dark: '#064e3b', light: '#ffffff' } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [waUrl]);

  const handleCopy = async () => {
    if (!waUrl) return;
    await navigator.clipboard.writeText(waUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr] items-start">
      <div className="space-y-4">
        <div className="grid grid-cols-[110px_1fr] gap-3">
          <div>
            <label className="text-xs text-slate-500">Country Code</label>
            <input value={countryCode} onChange={(e) => setCountryCode(e.target.value)} placeholder="92" className={`${inputCls} mt-1`} />
          </div>
          <div>
            <label className="text-xs text-slate-500">WhatsApp Number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="3001234567" className={`${inputCls} mt-1`} />
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-500">Pre-filled Message (English or Urdu)</label>
          <textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full mt-1 rounded-lg border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#0B0F14] p-3 text-sm focus:border-emerald-500 focus:outline-none" />
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#222B38] bg-slate-50 dark:bg-[#11161D] p-3 font-mono text-xs break-all text-emerald-700 dark:text-emerald-400">
          {waUrl || 'Enter a valid WhatsApp number'}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <a href={waUrl || '#'} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
            <MessageCircle className="w-4 h-4" /> Open WhatsApp Chat <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button type="button" onClick={() => void handleCopy()} disabled={!waUrl} className={btnSecondary}>
            <Copy className="w-4 h-4" /> {copied ? 'Copied!' : 'Copy Link'}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-5 text-center space-y-3">
        <div className="text-xs font-semibold text-slate-500">Scan to Chat (WhatsApp QR Code)</div>
        {qrDataUrl ? (
          <>
            <img src={qrDataUrl} alt="WhatsApp chat QR code" loading="lazy" decoding="async" className="mx-auto h-52 w-52 rounded-lg bg-white p-2 border border-slate-200" />
            <a href={qrDataUrl} download={`whatsapp-qr-${cleanedNumber}.png`} className={`${btnSecondary} w-full`}>
              <Download className="w-4 h-4" /> Download QR PNG
            </a>
          </>
        ) : (
          <div className="py-16 text-xs text-slate-400">Enter a phone number to generate QR code</div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 4. Social Media Thumbnail & Post Resizer (ZIP Pack)
// ============================================================================
const SOCIAL_SIZES = [
  { id: 'yt-thumb', label: 'YouTube Thumbnail', w: 1280, h: 720 },
  { id: 'ig-post', label: 'Instagram Post', w: 1080, h: 1080 },
  { id: 'ig-story', label: 'Story / Reels / TikTok', w: 1080, h: 1920 },
  { id: 'fb-cover', label: 'Facebook Cover', w: 820, h: 312 },
  { id: 'li-banner', label: 'LinkedIn Banner', w: 1584, h: 396 },
  { id: 'x-header', label: 'X / Twitter Header', w: 1500, h: 500 },
];

export function SocialMediaResizerTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [fitMode, setFitMode] = useState<'cover' | 'blur-fit'>('blur-fit');
  const [previews, setPreviews] = useState<Array<{ id: string; label: string; w: number; h: number; url: string; blob: Blob }>>([]);
  const [busy, setBusy] = useState(false);

  const generateAll = async (img: HTMLImageElement, mode: 'cover' | 'blur-fit') => {
    setBusy(true);
    try {
      const results: Array<{ id: string; label: string; w: number; h: number; url: string; blob: Blob }> = [];
      for (const s of SOCIAL_SIZES) {
        const c = document.createElement('canvas');
        c.width = s.w;
        c.height = s.h;
        const ctx = c.getContext('2d');
        if (!ctx) continue;

        if (mode === 'blur-fit') {
          const bgScale = Math.max(s.w / img.naturalWidth, s.h / img.naturalHeight);
          const bw = img.naturalWidth * bgScale;
          const bh = img.naturalHeight * bgScale;
          ctx.filter = 'blur(24px) brightness(0.75)';
          ctx.drawImage(img, (s.w - bw) / 2, (s.h - bh) / 2, bw, bh);
          ctx.filter = 'none';
          const fgScale = Math.min(s.w / img.naturalWidth, s.h / img.naturalHeight);
          const fw = img.naturalWidth * fgScale;
          const fh = img.naturalHeight * fgScale;
          ctx.drawImage(img, (s.w - fw) / 2, (s.h - fh) / 2, fw, fh);
        } else {
          const scale = Math.max(s.w / img.naturalWidth, s.h / img.naturalHeight);
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          ctx.drawImage(img, (s.w - dw) / 2, (s.h - dh) / 2, dw, dh);
        }

        const blob = await canvasToBlob(c, 'image/jpeg', 0.9);
        results.push({ ...s, blob, url: URL.createObjectURL(blob) });
      }
      setPreviews((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.url));
        return results;
      });
    } finally {
      setBusy(false);
    }
  };

  const onUpload = async ([f]: File[]) => {
    const { img } = await loadImageFromFile(f);
    setFile(f);
    setImgEl(img);
    await generateAll(img, fitMode);
  };

  useEffect(() => {
    if (imgEl) void generateAll(imgEl, fitMode);
  }, [fitMode]);

  useEffect(() => {
    return () => previews.forEach((p) => URL.revokeObjectURL(p.url));
  }, []);

  const downloadZip = async () => {
    const zip = new JSZip();
    for (const p of previews) {
      zip.file(`${p.id}-${p.w}x${p.h}.jpg`, p.blob);
    }
    const content = await zip.generateAsync({ type: 'blob' });
    triggerBlobDownload(content, 'smarttools-social-pack.zip');
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        accept="image/jpeg,image/png,image/webp"
        maxSizeMB={25}
        files={file ? [file] : []}
        onFiles={(f) => void onUpload(f)}
        onRemoveFile={() => {
          setFile(null);
          setImgEl(null);
          setPreviews((prev) => { prev.forEach((p) => URL.revokeObjectURL(p.url)); return []; });
        }}
      />

      {imgEl && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#222B38] p-1 bg-slate-50 dark:bg-[#0B0F14]">
              <button type="button" onClick={() => setFitMode('blur-fit')} className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${fitMode === 'blur-fit' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                Smart Blur-Fit (No Cropping)
              </button>
              <button type="button" onClick={() => setFitMode('cover')} className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${fitMode === 'cover' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                Fill &amp; Crop Center
              </button>
            </div>
            <button type="button" onClick={() => void downloadZip()} disabled={busy || !previews.length} className={btnPrimary}>
              <Download className="w-4 h-4" /> Download All 6 (ZIP)
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {previews.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">{p.label}</span>
                  <span className="font-mono text-slate-500 tabular-nums">{p.w}×{p.h}</span>
                </div>
                <div className="aspect-video overflow-hidden rounded-lg bg-slate-100 dark:bg-[#0B0F14] flex items-center justify-center">
                  <img src={p.url} alt={p.label} className="max-h-full max-w-full object-contain" />
                </div>
                <button type="button" onClick={() => triggerBlobDownload(p.blob, `${p.id}-${p.w}x${p.h}.jpg`)} className={`${btnSecondary} w-full`}>
                  <Download className="w-3.5 h-3.5" /> Download JPG
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
