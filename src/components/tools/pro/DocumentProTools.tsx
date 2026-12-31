import { Download, Eraser, Plus, Printer, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { type ChangeEvent, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { triggerBlobDownload } from '../../../utils/format';
import { canvasToBlob, loadImageFromFile } from '../../../utils/imageUtils';
import { FileDropzone } from '../../ui/FileDropzone';
import { StatusBanner } from '../../ui/StatusBanner';

const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] hover:bg-slate-50 dark:hover:bg-[#19212C] disabled:opacity-50 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';
const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#0B0F14] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none';
const textAreaCls =
  'w-full rounded-lg border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#0B0F14] p-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none';

function escHtml(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openPrintHtml(title: string, bodyHtml: string, extraCss = '') {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    iframe.remove();
    return false;
  }

  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(title)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    *{box-sizing:border-box}body{margin:0;padding:28px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#0f172a;background:#fff}
    @media print{body{padding:0}@page{margin:14mm}}
    ${extraCss}
  </style></head><body>${bodyHtml}</body></html>`);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1200);
  }, 400);
  return true;
}

// ============================================================================
// 1. Invoice & Receipt Generator
// ============================================================================
interface InvoiceItem {
  id: string;
  desc: string;
  qty: number;
  price: number;
}

interface InvoiceState {
  currency: string;
  invoiceNo: string;
  issueDate: string;
  dueDate: string;
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  clientName: string;
  clientAddress: string;
  clientPhone: string;
  taxPct: number;
  discountAmt: number;
  notes: string;
  items: InvoiceItem[];
}

const DEFAULT_INVOICE: InvoiceState = {
  currency: 'PKR',
  invoiceNo: 'INV-1001',
  issueDate: new Date().toISOString().slice(0, 10),
  dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  businessName: 'Your Business Name',
  businessAddress: 'Main Boulevard, Gulberg, Lahore',
  businessPhone: '+92 300 0000000',
  clientName: 'Client / Customer Name',
  clientAddress: 'Karachi, Pakistan',
  clientPhone: '',
  taxPct: 0,
  discountAmt: 0,
  notes: 'Payment via Bank Transfer / JazzCash / EasyPaisa.\nThank you for your business!',
  items: [
    { id: '1', desc: 'Web Design & Development Package', qty: 1, price: 25000 },
    { id: '2', desc: 'Domain & Annual Hosting Setup', qty: 1, price: 8500 },
  ],
};

export function InvoiceGeneratorTool() {
  const [inv, setInv] = useState<InvoiceState>(() => {
    try {
      const saved = localStorage.getItem('smarttools-pk-invoice-draft');
      return saved ? { ...DEFAULT_INVOICE, ...JSON.parse(saved) } : DEFAULT_INVOICE;
    } catch {
      return DEFAULT_INVOICE;
    }
  });
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const subtotal = useMemo(() => inv.items.reduce((s, it) => s + Math.max(0, it.qty) * Math.max(0, it.price), 0), [inv.items]);
  const taxAmt = useMemo(() => ((subtotal - Math.max(0, inv.discountAmt)) * Math.max(0, inv.taxPct)) / 100, [subtotal, inv.discountAmt, inv.taxPct]);
  const grandTotal = Math.max(0, subtotal - Math.max(0, inv.discountAmt) + taxAmt);

  const fmt = (n: number) => `${inv.currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const updateItem = (id: string, field: keyof InvoiceItem, value: string | number) => {
    setInv((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, [field]: value } : it)),
    }));
  };

  const handleSave = () => {
    try {
      localStorage.setItem('smarttools-pk-invoice-draft', JSON.stringify(inv));
      setNotice('Draft saved locally in your browser.');
    } catch {
      setNotice('Could not save draft (storage full or blocked).');
    }
  };

  const handleLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(String(reader.result));
    reader.readAsDataURL(f);
    e.target.value = '';
  };

  const handlePrint = () => {
    const rowsHtml = inv.items
      .map(
        (it) => `<tr>
          <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0">${escHtml(it.desc)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right">${it.qty}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right">${fmt(it.price)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600">${fmt(it.qty * it.price)}</td>
        </tr>`
      )
      .join('');

    const html = `
      <div style="max-width:780px;margin:0 auto">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #059669;padding-bottom:18px;margin-bottom:24px">
          <div>
            ${logoUrl ? `<img src="${logoUrl}" style="max-height:56px;margin-bottom:8px;display:block" alt="Logo"/>` : ''}
            <h1 style="margin:0;font-size:22px;font-family:'Bricolage Grotesque',sans-serif">${escHtml(inv.businessName)}</h1>
            <p style="margin:4px 0 0;font-size:12px;color:#475569;white-space:pre-line">${escHtml(inv.businessAddress)}</p>
            ${inv.businessPhone ? `<p style="margin:2px 0 0;font-size:12px;color:#475569">${escHtml(inv.businessPhone)}</p>` : ''}
          </div>
          <div style="text-align:right">
            <div style="font-size:26px;font-weight:700;color:#059669;letter-spacing:0.04em">INVOICE</div>
            <div style="font-size:13px;margin-top:6px;font-weight:600">#${escHtml(inv.invoiceNo)}</div>
            <div style="font-size:12px;color:#475569;margin-top:4px">Date: ${escHtml(inv.issueDate)}</div>
            <div style="font-size:12px;color:#475569">Due: ${escHtml(inv.dueDate)}</div>
          </div>
        </div>
        <div style="margin-bottom:24px;background:#f8fafc;padding:14px;border-radius:8px;border:1px solid #e2e8f0">
          <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:4px">Bill To</div>
          <div style="font-size:15px;font-weight:600">${escHtml(inv.clientName)}</div>
          <div style="font-size:12px;color:#475569;white-space:pre-line;margin-top:2px">${escHtml(inv.clientAddress)}</div>
          ${inv.clientPhone ? `<div style="font-size:12px;color:#475569;margin-top:2px">${escHtml(inv.clientPhone)}</div>` : ''}
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <thead>
            <tr style="background:#0f172a;color:#fff">
              <th style="padding:10px 8px;text-align:left">Description</th>
              <th style="padding:10px 8px;text-align:right">Qty</th>
              <th style="padding:10px 8px;text-align:right">Rate</th>
              <th style="padding:10px 8px;text-align:right">Amount</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div style="margin-top:20px;margin-left:auto;max-width:300px;font-size:13px">
          <div style="display:flex;justify-content:space-between;padding:5px 0"><span>Subtotal</span><span>${fmt(subtotal)}</span></div>
          ${inv.discountAmt > 0 ? `<div style="display:flex;justify-content:space-between;padding:5px 0;color:#b91c1c"><span>Discount</span><span>- ${fmt(inv.discountAmt)}</span></div>` : ''}
          ${inv.taxPct > 0 ? `<div style="display:flex;justify-content:space-between;padding:5px 0"><span>GST / Tax (${inv.taxPct}%)</span><span>${fmt(taxAmt)}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;padding:10px 0;margin-top:6px;border-top:2px solid #059669;font-size:16px;font-weight:700;color:#065f46"><span>Total Due</span><span>${fmt(grandTotal)}</span></div>
        </div>
        ${inv.notes ? `<div style="margin-top:32px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:12px;color:#475569;white-space:pre-line"><strong>Notes / Payment Details:</strong>\n${escHtml(inv.notes)}</div>` : ''}
      </div>`;
    const ok = openPrintHtml(`Invoice ${inv.invoiceNo}`, html);
    if (!ok) setNotice('Please allow pop-ups in your browser to print or save as PDF.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={handlePrint} className={btnPrimary}>
          <Printer className="w-4 h-4" /> Print / Save as PDF
        </button>
        <button type="button" onClick={handleSave} className={btnSecondary}>
          <Save className="w-4 h-4" /> Save Draft
        </button>
        <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogo} className="hidden" />
        <button type="button" onClick={() => logoInputRef.current?.click()} className={btnSecondary}>
          <Upload className="w-4 h-4" /> {logoUrl ? 'Change Logo' : 'Add Logo'}
        </button>
        <button type="button" onClick={() => { setInv(DEFAULT_INVOICE); setLogoUrl(null); }} className={btnSecondary}>
          <RotateCcw className="w-4 h-4" /> Reset
        </button>
      </div>

      {notice && <StatusBanner variant="success">{notice}</StatusBanner>}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-slate-500 dark:text-slate-400">Currency</label>
              <select value={inv.currency} onChange={(e) => setInv({ ...inv, currency: e.target.value })} className={`${inputCls} mt-1`}>
                <option value="PKR">PKR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="SAR">SAR</option>
                <option value="AED">AED</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 dark:text-slate-400">Invoice #</label>
              <input value={inv.invoiceNo} onChange={(e) => setInv({ ...inv, invoiceNo: e.target.value })} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500 dark:text-slate-400">Issue Date</label>
              <input type="date" value={inv.issueDate} onChange={(e) => setInv({ ...inv, issueDate: e.target.value })} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs text-slate-500 dark:text-slate-400">Due Date</label>
              <input type="date" value={inv.dueDate} onChange={(e) => setInv({ ...inv, dueDate: e.target.value })} className={`${inputCls} mt-1`} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">From (Your Business)</h3>
              <input placeholder="Business name" value={inv.businessName} onChange={(e) => setInv({ ...inv, businessName: e.target.value })} className={inputCls} />
              <input placeholder="Address" value={inv.businessAddress} onChange={(e) => setInv({ ...inv, businessAddress: e.target.value })} className={inputCls} />
              <input placeholder="Phone / Email" value={inv.businessPhone} onChange={(e) => setInv({ ...inv, businessPhone: e.target.value })} className={inputCls} />
            </div>
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Bill To (Client)</h3>
              <input placeholder="Client name" value={inv.clientName} onChange={(e) => setInv({ ...inv, clientName: e.target.value })} className={inputCls} />
              <input placeholder="Client address" value={inv.clientAddress} onChange={(e) => setInv({ ...inv, clientAddress: e.target.value })} className={inputCls} />
              <input placeholder="Client phone / email" value={inv.clientPhone} onChange={(e) => setInv({ ...inv, clientPhone: e.target.value })} className={inputCls} />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Line Items</h3>
              <button
                type="button"
                onClick={() => setInv({ ...inv, items: [...inv.items, { id: String(Date.now()), desc: '', qty: 1, price: 0 }] })}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add item
              </button>
            </div>
            <div className="space-y-2">
              {inv.items.map((item) => (
                <div key={item.id} className="grid grid-cols-[1fr_72px_110px_36px] gap-2 items-center">
                  <input
                    placeholder="Service or product"
                    value={item.desc}
                    onChange={(e) => updateItem(item.id, 'desc', e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.qty}
                    onChange={(e) => updateItem(item.id, 'qty', Number(e.target.value))}
                    className={`${inputCls} tabular-nums text-right`}
                    aria-label="Quantity"
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.price}
                    onChange={(e) => updateItem(item.id, 'price', Number(e.target.value))}
                    className={`${inputCls} tabular-nums text-right`}
                    aria-label="Unit Price"
                  />
                  <button
                    type="button"
                    onClick={() => setInv({ ...inv, items: inv.items.filter((x) => x.id !== item.id) })}
                    className="inline-flex h-10 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 dark:text-slate-400">Discount Amount ({inv.currency})</label>
              <input
                type="number"
                min={0}
                value={inv.discountAmt}
                onChange={(e) => setInv({ ...inv, discountAmt: Number(e.target.value) })}
                className={`${inputCls} mt-1 tabular-nums`}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 dark:text-slate-400">GST / Tax (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={inv.taxPct}
                onChange={(e) => setInv({ ...inv, taxPct: Number(e.target.value) })}
                className={`${inputCls} mt-1 tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400">Payment Notes / IBAN / JazzCash / EasyPaisa</label>
            <textarea rows={3} value={inv.notes} onChange={(e) => setInv({ ...inv, notes: e.target.value })} className={`${textAreaCls} mt-1`} />
          </div>
        </div>

        {/* Live crisp invoice preview */}
        <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white text-slate-900 p-6 shadow-sm self-start">
          <div className="flex items-start justify-between gap-4 border-b-2 border-emerald-600 pb-4">
            <div>
              {logoUrl && <img src={logoUrl} alt="Business logo" className="max-h-12 mb-2 object-contain" />}
              <div className="text-lg font-bold leading-tight">{inv.businessName || 'Business Name'}</div>
              <div className="text-xs text-slate-500 mt-1 whitespace-pre-line">{inv.businessAddress}</div>
              {inv.businessPhone && <div className="text-xs text-slate-500">{inv.businessPhone}</div>}
            </div>
            <div className="text-right shrink-0">
              <div className="text-xl font-extrabold text-emerald-600 tracking-wide">INVOICE</div>
              <div className="text-xs font-semibold mt-1 tabular-nums">#{inv.invoiceNo}</div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">Issued: {inv.issueDate}</div>
              <div className="text-[11px] text-slate-500 tabular-nums">Due: {inv.dueDate}</div>
            </div>
          </div>

          <div className="my-4 rounded-lg bg-slate-50 p-3 text-xs border border-slate-100">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bill To</div>
            <div className="text-sm font-semibold text-slate-900 mt-0.5">{inv.clientName || 'Client Name'}</div>
            <div className="text-slate-600">{inv.clientAddress}</div>
            {inv.clientPhone && <div className="text-slate-600">{inv.clientPhone}</div>}
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="py-2 px-2.5 text-left rounded-l">Item</th>
                <th className="py-2 px-2 text-right">Qty</th>
                <th className="py-2 px-2 text-right">Rate</th>
                <th className="py-2 px-2.5 text-right rounded-r">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inv.items.map((it) => (
                <tr key={it.id}>
                  <td className="py-2 px-2.5">{it.desc || '—'}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{it.qty}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{it.price.toLocaleString()}</td>
                  <td className="py-2 px-2.5 text-right font-semibold tabular-nums">{(it.qty * it.price).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 ml-auto max-w-[240px] space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{fmt(subtotal)}</span>
            </div>
            {inv.discountAmt > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Discount</span>
                <span className="tabular-nums">- {fmt(inv.discountAmt)}</span>
              </div>
            )}
            {inv.taxPct > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>GST / Tax ({inv.taxPct}%)</span>
                <span className="tabular-nums">{fmt(taxAmt)}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-emerald-600 pt-2 text-sm font-bold text-emerald-700">
              <span>Total Due</span>
              <span className="tabular-nums">{fmt(grandTotal)}</span>
            </div>
          </div>

          {inv.notes && (
            <div className="mt-5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 whitespace-pre-line">
              {inv.notes}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. CV / Resume Builder
// ============================================================================
interface CvExperience {
  id: string;
  role: string;
  company: string;
  period: string;
  details: string;
}

interface CvEducation {
  id: string;
  degree: string;
  institute: string;
  year: string;
}

interface CvData {
  theme: 'emerald' | 'slate' | 'amber';
  fullName: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  summary: string;
  skills: string;
  languages: string;
  experience: CvExperience[];
  education: CvEducation[];
}

const DEFAULT_CV: CvData = {
  theme: 'emerald',
  fullName: 'Muhammad Ali Khan',
  title: 'Digital Marketing & Web Specialist',
  email: 'ali.khan@example.com',
  phone: '+92 300 1234567',
  location: 'Lahore, Pakistan',
  website: 'linkedin.com/in/yourprofile',
  summary: 'Results-focused specialist with 4+ years of experience building websites, managing campaigns, and delivering measurable business growth.',
  skills: 'Web Development, SEO, Meta Ads, Google Analytics, Canva, Copywriting, Excel',
  languages: 'English (Fluent), Urdu (Native)',
  experience: [
    {
      id: '1',
      role: 'Senior Web & SEO Executive',
      company: 'Horizon Digital PK',
      period: '2023 – Present',
      details: 'Increased organic traffic by 140% and led redesign of 12 client websites with faster mobile load times.',
    },
  ],
  education: [
    { id: '1', degree: 'BS Computer Science', institute: 'University of the Punjab', year: '2019 – 2023' },
  ],
};

export function ResumeBuilderTool() {
  const [cv, setCv] = useState<CvData>(DEFAULT_CV);
  const [photo, setPhoto] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const photoRef = useRef<HTMLInputElement | null>(null);

  const accentHex = cv.theme === 'emerald' ? '#059669' : cv.theme === 'amber' ? '#b45309' : '#1e293b';

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(String(reader.result));
    reader.readAsDataURL(f);
    e.target.value = '';
  };

  const handlePrint = () => {
    const expHtml = cv.experience
      .map(
        (x) => `<div style="margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px"><span>${escHtml(x.role)} — ${escHtml(x.company)}</span><span style="color:#64748b;font-weight:500">${escHtml(x.period)}</span></div>
          <p style="margin:4px 0 0;font-size:12px;color:#334155;line-height:1.55;white-space:pre-line">${escHtml(x.details)}</p>
        </div>`
      )
      .join('');
    const eduHtml = cv.education
      .map(
        (e) => `<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px">
          <span><strong>${escHtml(e.degree)}</strong> · ${escHtml(e.institute)}</span>
          <span style="color:#64748b">${escHtml(e.year)}</span>
        </div>`
      )
      .join('');

    const html = `<div style="max-width:760px;margin:0 auto">
      <div style="display:flex;gap:18px;align-items:center;border-bottom:3px solid ${accentHex};padding-bottom:16px;margin-bottom:18px">
        ${photo ? `<img src="${photo}" style="width:76px;height:76px;border-radius:10px;object-fit:cover" alt="Photo"/>` : ''}
        <div>
          <h1 style="margin:0;font-size:26px;font-family:'Bricolage Grotesque',sans-serif;color:#0f172a">${escHtml(cv.fullName)}</h1>
          <div style="font-size:14px;font-weight:600;color:${accentHex};margin-top:2px">${escHtml(cv.title)}</div>
          <div style="font-size:11.5px;color:#475569;margin-top:6px">${[cv.email, cv.phone, cv.location, cv.website].filter(Boolean).map(escHtml).join('  ·  ')}</div>
        </div>
      </div>
      ${cv.summary ? `<section style="margin-bottom:18px"><h2 style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:${accentHex};margin:0 0 6px">Profile Summary</h2><p style="margin:0;font-size:12.5px;color:#334155;line-height:1.6">${escHtml(cv.summary)}</p></section>` : ''}
      <section style="margin-bottom:18px"><h2 style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:${accentHex};margin:0 0 8px">Experience</h2>${expHtml}</section>
      <section style="margin-bottom:18px"><h2 style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:${accentHex};margin:0 0 8px">Education</h2>${eduHtml}</section>
      <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:20px">
        <section><h2 style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:${accentHex};margin:0 0 6px">Skills</h2><p style="margin:0;font-size:12px;color:#334155;line-height:1.6">${escHtml(cv.skills)}</p></section>
        <section><h2 style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:${accentHex};margin:0 0 6px">Languages</h2><p style="margin:0;font-size:12px;color:#334155;line-height:1.6">${escHtml(cv.languages)}</p></section>
      </div>
    </div>`;
    const ok = openPrintHtml(`${cv.fullName} - CV`, html);
    if (!ok) setNotice('Please allow pop-ups in your browser to export your CV as PDF.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={handlePrint} className={btnPrimary}>
          <Printer className="w-4 h-4" /> Print / Download PDF
        </button>
        <input ref={photoRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
        <button type="button" onClick={() => photoRef.current?.click()} className={btnSecondary}>
          <Upload className="w-4 h-4" /> {photo ? 'Change Photo' : 'Add Photo (optional)'}
        </button>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#222B38] p-1 bg-slate-50 dark:bg-[#0B0F14]">
          {(['emerald', 'slate', 'amber'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setCv({ ...cv, theme: t })}
              className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                cv.theme === t ? 'bg-white dark:bg-[#19212C] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {notice && <StatusBanner variant="warning">{notice}</StatusBanner>}

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <input placeholder="Full Name" value={cv.fullName} onChange={(e) => setCv({ ...cv, fullName: e.target.value })} className={inputCls} />
            <input placeholder="Job Title" value={cv.title} onChange={(e) => setCv({ ...cv, title: e.target.value })} className={inputCls} />
            <input placeholder="Email" value={cv.email} onChange={(e) => setCv({ ...cv, email: e.target.value })} className={inputCls} />
            <input placeholder="Phone" value={cv.phone} onChange={(e) => setCv({ ...cv, phone: e.target.value })} className={inputCls} />
            <input placeholder="City, Country" value={cv.location} onChange={(e) => setCv({ ...cv, location: e.target.value })} className={inputCls} />
            <input placeholder="LinkedIn / Portfolio" value={cv.website} onChange={(e) => setCv({ ...cv, website: e.target.value })} className={inputCls} />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500">Professional Summary</label>
            <textarea rows={3} value={cv.summary} onChange={(e) => setCv({ ...cv, summary: e.target.value })} className={`${textAreaCls} mt-1`} />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Work Experience</h3>
              <button
                type="button"
                onClick={() =>
                  setCv({
                    ...cv,
                    experience: [...cv.experience, { id: String(Date.now()), role: '', company: '', period: '', details: '' }],
                  })
                }
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                + Add Role
              </button>
            </div>
            {cv.experience.map((exp) => (
              <div key={exp.id} className="rounded-xl border border-slate-200 dark:border-[#222B38] p-3 space-y-2">
                <div className="grid sm:grid-cols-3 gap-2">
                  <input placeholder="Role" value={exp.role} onChange={(e) => setCv({ ...cv, experience: cv.experience.map((x) => (x.id === exp.id ? { ...x, role: e.target.value } : x)) })} className={inputCls} />
                  <input placeholder="Company" value={exp.company} onChange={(e) => setCv({ ...cv, experience: cv.experience.map((x) => (x.id === exp.id ? { ...x, company: e.target.value } : x)) })} className={inputCls} />
                  <input placeholder="2022 – Present" value={exp.period} onChange={(e) => setCv({ ...cv, experience: cv.experience.map((x) => (x.id === exp.id ? { ...x, period: e.target.value } : x)) })} className={inputCls} />
                </div>
                <textarea rows={2} placeholder="Key achievements..." value={exp.details} onChange={(e) => setCv({ ...cv, experience: cv.experience.map((x) => (x.id === exp.id ? { ...x, details: e.target.value } : x)) })} className={textAreaCls} />
                {cv.experience.length > 1 && (
                  <button type="button" onClick={() => setCv({ ...cv, experience: cv.experience.filter((x) => x.id !== exp.id) })} className="text-xs text-rose-500 hover:underline cursor-pointer">
                    Remove role
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Education</h3>
              <button
                type="button"
                onClick={() => setCv({ ...cv, education: [...cv.education, { id: String(Date.now()), degree: '', institute: '', year: '' }] })}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                + Add Degree
              </button>
            </div>
            {cv.education.map((edu) => (
              <div key={edu.id} className="grid sm:grid-cols-[1.2fr_1.2fr_100px_32px] gap-2 items-center">
                <input placeholder="Degree" value={edu.degree} onChange={(e) => setCv({ ...cv, education: cv.education.map((x) => (x.id === edu.id ? { ...x, degree: e.target.value } : x)) })} className={inputCls} />
                <input placeholder="University / College" value={edu.institute} onChange={(e) => setCv({ ...cv, education: cv.education.map((x) => (x.id === edu.id ? { ...x, institute: e.target.value } : x)) })} className={inputCls} />
                <input placeholder="Year" value={edu.year} onChange={(e) => setCv({ ...cv, education: cv.education.map((x) => (x.id === edu.id ? { ...x, year: e.target.value } : x)) })} className={inputCls} />
                <button type="button" onClick={() => setCv({ ...cv, education: cv.education.filter((x) => x.id !== edu.id) })} className="text-slate-400 hover:text-rose-500 cursor-pointer" aria-label="Remove education">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500">Skills (comma separated)</label>
              <input value={cv.skills} onChange={(e) => setCv({ ...cv, skills: e.target.value })} className={`${inputCls} mt-1`} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Languages</label>
              <input value={cv.languages} onChange={(e) => setCv({ ...cv, languages: e.target.value })} className={`${inputCls} mt-1`} />
            </div>
          </div>
        </div>

        {/* Live CV Preview */}
        <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white text-slate-900 p-6 shadow-sm self-start space-y-5">
          <div className="flex items-center gap-4 pb-4" style={{ borderBottom: `3px solid ${accentHex}` }}>
            {photo && <img src={photo} alt="CV profile" className="h-16 w-16 rounded-lg object-cover shrink-0" />}
            <div className="min-w-0">
              <div className="text-2xl font-bold tracking-tight truncate">{cv.fullName || 'Your Name'}</div>
              <div className="text-sm font-semibold" style={{ color: accentHex }}>{cv.title}</div>
              <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-2">
                {[cv.email, cv.phone, cv.location, cv.website].filter(Boolean).map((item, i) => (
                  <span key={i}>{i > 0 ? '· ' : ''}{item}</span>
                ))}
              </div>
            </div>
          </div>

          {cv.summary && (
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: accentHex }}>Summary</h4>
              <p className="text-xs text-slate-700 leading-relaxed">{cv.summary}</p>
            </div>
          )}

          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: accentHex }}>Experience</h4>
            <div className="space-y-3">
              {cv.experience.map((x) => (
                <div key={x.id}>
                  <div className="flex justify-between text-xs font-bold gap-2">
                    <span>{x.role} · {x.company}</span>
                    <span className="text-slate-500 font-medium shrink-0">{x.period}</span>
                  </div>
                  <p className="text-[11.5px] text-slate-600 mt-0.5 leading-relaxed whitespace-pre-line">{x.details}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: accentHex }}>Education</h4>
            <div className="space-y-1.5">
              {cv.education.map((e) => (
                <div key={e.id} className="flex justify-between text-xs">
                  <span><strong>{e.degree}</strong> · {e.institute}</span>
                  <span className="text-slate-500">{e.year}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: accentHex }}>Skills</h4>
              <p className="text-slate-700 leading-relaxed">{cv.skills}</p>
            </div>
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: accentHex }}>Languages</h4>
              <p className="text-slate-700 leading-relaxed">{cv.languages}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. Signature Maker & Transparent Stamp
// ============================================================================
const SIG_FONTS = [
  { id: 'Great Vibes', label: 'Classic Cursive', weight: 400 },
  { id: 'Dancing Script', label: 'Modern Script', weight: 600 },
  { id: 'Caveat', label: 'Natural Pen', weight: 600 },
];

const SIGNATURE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=Dancing+Script:wght@600;700&family=Great+Vibes&display=swap';

export function SignatureMakerTool() {
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [penColor, setPenColor] = useState('#0f172a');
  const [penWidth, setPenWidth] = useState(3);
  const [typedName, setTypedName] = useState('Daniyal Khan');
  const [sigFont, setSigFont] = useState(SIG_FONTS[0].id);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);

  // Lazy-load cursive signature fonts ONLY on the Signature Maker page
  useEffect(() => {
    let active = true;
    const id = 'smarttools-signature-fonts';

    const warmFonts = () => {
      if (!document.fonts?.load) {
        if (active) setFontsLoaded(true);
        return;
      }
      Promise.allSettled(
        SIG_FONTS.map((f) => document.fonts.load(`${f.weight} 92px "${f.id}"`)),
      ).then(() => {
        if (active) setFontsLoaded(true);
      });
    };

    const existing = document.getElementById(id) as HTMLLinkElement | null;
    if (existing) {
      if (existing.sheet) {
        warmFonts();
      } else {
        existing.addEventListener('load', warmFonts, { once: true });
      }
    } else {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = SIGNATURE_FONTS_HREF;
      link.addEventListener('load', warmFonts, { once: true });
      document.head.appendChild(link);
    }

    return () => {
      active = false;
    };
  }, []);

  const renderTyped = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const activeFont = SIG_FONTS.find((f) => f.id === sigFont) ?? SIG_FONTS[0];
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = penColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${activeFont.weight} 92px "${activeFont.id}", cursive`;
    ctx.fillText(typedName || 'Signature', c.width / 2, c.height / 2);
  };

  useEffect(() => {
    if (mode !== 'type') return undefined;
    let active = true;
    const activeFont = SIG_FONTS.find((f) => f.id === sigFont) ?? SIG_FONTS[0];
    renderTyped();
    if (document.fonts?.load) {
      document.fonts
        .load(`${activeFont.weight} 92px "${activeFont.id}"`)
        .then(() => {
          if (active) renderTyped();
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [mode, typedName, sigFont, penColor, fontsLoaded]);

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  };

  const getPt = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'draw') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastRef.current = getPt(e);
  };

  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'draw' || !drawingRef.current || !lastRef.current) return;
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!ctx) return;
    const pt = getPt(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = penWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastRef.current.x, lastRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastRef.current = pt;
  };

  const onUp = () => {
    drawingRef.current = false;
    lastRef.current = null;
  };

  const handleDownload = async () => {
    const c = canvasRef.current;
    if (!c) return;
    const blob = await canvasToBlob(c, 'image/png');
    triggerBlobDownload(blob, 'smarttools-signature-transparent.png');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setMode('draw'); clearCanvas(); }} className={mode === 'draw' ? btnPrimary : btnSecondary}>
          Draw Signature
        </button>
        <button type="button" onClick={() => setMode('type')} className={mode === 'type' ? btnPrimary : btnSecondary}>
          Type Signature
        </button>
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 dark:border-[#222B38] bg-slate-50 dark:bg-[#11161D] p-4">
        <div className="grid sm:grid-cols-2 gap-4 items-center">
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Ink:</span>
            {['#0f172a', '#1d4ed8', '#059669', '#dc2626'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setPenColor(c)}
                className={`h-7 w-7 rounded-full border-2 cursor-pointer ${penColor === c ? 'border-emerald-500 scale-110' : 'border-slate-300'}`}
                style={{ backgroundColor: c }}
                aria-label={`Ink color ${c}`}
              />
            ))}
          </div>

          {mode === 'draw' ? (
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">Thickness: {penWidth}px</span>
              <input type="range" min={1} max={10} value={penWidth} onChange={(e) => setPenWidth(Number(e.target.value))} className="w-full accent-emerald-600" />
            </div>
          ) : (
            <input
              placeholder="Type your name"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              className={inputCls}
              aria-label="Typed signature name"
            />
          )}
        </div>

        {mode === 'type' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Signature style">
            {SIG_FONTS.map((f) => {
              const selected = sigFont === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSigFont(f.id)}
                  className={`rounded-xl border px-3 py-2.5 text-center transition-colors cursor-pointer ${
                    selected
                      ? 'border-emerald-500 bg-white dark:bg-[#0d131a] ring-2 ring-emerald-500/30'
                      : 'border-slate-200 dark:border-[#2a3443] bg-white/70 dark:bg-[#0d131a]/60 hover:border-emerald-400/60'
                  }`}
                >
                  <span
                    className="block truncate text-2xl sm:text-3xl leading-tight"
                    style={{
                      fontFamily: `"${f.id}", cursive`,
                      fontWeight: f.weight,
                      color: penColor === '#0f172a' ? undefined : penColor,
                    }}
                  >
                    {typedName.trim() || 'Your Name'}
                  </span>
                  <span className="mt-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {f.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#222B38] checker-bg p-3 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={900}
          height={280}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          className={`w-full h-auto bg-white/75 rounded-lg touch-none ${mode === 'draw' ? 'cursor-crosshair' : ''}`}
        />
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={() => void handleDownload()} className={btnPrimary}>
          <Download className="w-4 h-4" /> Download Transparent PNG
        </button>
        <button type="button" onClick={clearCanvas} className={btnSecondary}>
          <Eraser className="w-4 h-4" /> Clear
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 4. Passport Photo Maker (Printable 4×6" Sheet)
// ============================================================================
const PHOTO_PRESETS = [
  { id: 'pk', label: 'Pakistan Passport / CNIC (35 × 45 mm)', w: 413, h: 531, cols: 4, rows: 2 },
  { id: 'us', label: 'US Visa / Passport (2 × 2 in)', w: 600, h: 600, cols: 3, rows: 2 },
  { id: 'uk', label: 'UK / Schengen (35 × 45 mm)', w: 413, h: 531, cols: 4, rows: 2 },
];

export function PassportPhotoMakerTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [presetId, setPresetId] = useState('pk');
  const [zoom, setZoom] = useState(1.1);
  const [offsetY, setOffsetY] = useState(0);
  const [bgColor, setBgColor] = useState('#ffffff');
  const sheetRef = useRef<HTMLCanvasElement | null>(null);
  const singleRef = useRef<HTMLCanvasElement | null>(null);

  const preset = PHOTO_PRESETS.find((p) => p.id === presetId) ?? PHOTO_PRESETS[0];

  const onUpload = async ([f]: File[]) => {
    const { img } = await loadImageFromFile(f);
    setFile(f);
    setImgEl(img);
  };

  useEffect(() => {
    if (!imgEl || !singleRef.current || !sheetRef.current) return;
    const sc = singleRef.current;
    sc.width = preset.w;
    sc.height = preset.h;
    const sctx = sc.getContext('2d');
    if (!sctx) return;

    sctx.fillStyle = bgColor;
    sctx.fillRect(0, 0, preset.w, preset.h);
    const scale = Math.max(preset.w / imgEl.naturalWidth, preset.h / imgEl.naturalHeight) * zoom;
    const dw = imgEl.naturalWidth * scale;
    const dh = imgEl.naturalHeight * scale;
    const dx = (preset.w - dw) / 2;
    const dy = (preset.h - dh) / 2 + offsetY;
    sctx.drawImage(imgEl, dx, dy, dw, dh);

    // Build printable 4×6" (1800×1200 px at 300 DPI)
    const sheet = sheetRef.current;
    sheet.width = 1800;
    sheet.height = 1200;
    const ctx = sheet.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sheet.width, sheet.height);

    const gap = 24;
    const totalW = preset.cols * preset.w + (preset.cols - 1) * gap;
    const totalH = preset.rows * preset.h + (preset.rows - 1) * gap;
    const fit = Math.min(1, (sheet.width - 60) / totalW, (sheet.height - 60) / totalH);
    const tw = preset.w * fit;
    const th = preset.h * fit;
    const tg = gap * fit;
    const startX = (sheet.width - (preset.cols * tw + (preset.cols - 1) * tg)) / 2;
    const startY = (sheet.height - (preset.rows * th + (preset.rows - 1) * tg)) / 2;

    for (let r = 0; r < preset.rows; r++) {
      for (let c = 0; c < preset.cols; c++) {
        const x = startX + c * (tw + tg);
        const y = startY + r * (th + tg);
        ctx.drawImage(sc, x, y, tw, th);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, tw, th);
      }
    }
  }, [imgEl, preset, zoom, offsetY, bgColor]);

  const downloadCanvas = async (ref: HTMLCanvasElement | null, name: string) => {
    if (!ref) return;
    const blob = await canvasToBlob(ref, 'image/jpeg', 0.95);
    triggerBlobDownload(blob, name);
  };

  return (
    <div className="space-y-6">
      <StatusBanner variant="info">
        Creates crisp 300-DPI single passport photos and a ready-to-print 4×6 inch sheet ({preset.cols * preset.rows} copies) with cut borders. Tip: Remove background first using our Background Remover for best results.
      </StatusBanner>

      <FileDropzone
        accept="image/jpeg,image/png,image/webp"
        maxSizeMB={20}
        files={file ? [file] : []}
        onFiles={(f) => void onUpload(f)}
        onRemoveFile={() => { setFile(null); setImgEl(null); }}
      />

      {imgEl && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-xl border border-slate-200 dark:border-[#222B38] bg-slate-50 dark:bg-[#11161D] p-4">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Size Preset</label>
              <select value={presetId} onChange={(e) => setPresetId(e.target.value)} className={`${inputCls} mt-1`}>
                {PHOTO_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Zoom ({zoom.toFixed(2)}×)</label>
              <input type="range" min={1} max={2.5} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full mt-3 accent-emerald-600" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Vertical Position</label>
              <input type="range" min={-200} max={200} step={5} value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} className="w-full mt-3 accent-emerald-600" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Background</label>
              <div className="flex items-center gap-2 mt-2">
                {['#ffffff', '#e0f2fe', '#dbeafe', '#2563eb'].map((c) => (
                  <button key={c} type="button" onClick={() => setBgColor(c)} className={`h-7 w-7 rounded-md border-2 cursor-pointer ${bgColor === c ? 'border-emerald-500' : 'border-slate-300'}`} style={{ backgroundColor: c }} aria-label={`Background ${c}`} />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={() => void downloadCanvas(sheetRef.current, `passport-sheet-4x6-${preset.id}.jpg`)} className={btnPrimary}>
              <Download className="w-4 h-4" /> Download 4×6" Sheet ({preset.cols * preset.rows} Photos)
            </button>
            <button type="button" onClick={() => void downloadCanvas(singleRef.current, `passport-single-${preset.id}.jpg`)} className={btnSecondary}>
              <Download className="w-4 h-4" /> Download Single Photo
            </button>
          </div>

          <div className="grid gap-6 md:grid-cols-[220px_1fr] items-start">
            <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white p-3 text-center">
              <canvas ref={singleRef} className="w-full h-auto rounded" />
              <p className="text-[11px] text-slate-500 mt-2 tabular-nums">Single ({preset.w} × {preset.h}px)</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#222B38] bg-white p-3 text-center">
              <canvas ref={sheetRef} className="w-full h-auto rounded border border-slate-100" />
              <p className="text-[11px] text-slate-500 mt-2 tabular-nums">Printable 4×6" Sheet (1800 × 1200px @ 300 DPI)</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
