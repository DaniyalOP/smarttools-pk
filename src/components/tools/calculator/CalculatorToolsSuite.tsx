import { useMemo, useState } from 'react';
import { evaluateMathExpression } from '../../../utils/dataParsers';
import { StatusBanner } from '../../ui/StatusBanner';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none';
const btnPrimary =
  'inline-flex items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors cursor-pointer';

// 1. Basic & Scientific Calculator (safe recursive-descent parser — NO eval)
function CalculatorPadTool({ scientific }: { scientific: boolean }) {
  const [expr, setExpr] = useState('');
  const [angleMode, setAngleMode] = useState<'deg' | 'rad'>('deg');
  const [history, setHistory] = useState<{ expr: string; res: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const append = (tok: string) => {
    setError(null);
    setExpr((prev) => prev + tok);
  };

  const evaluate = () => {
    if (!expr.trim()) return;
    setError(null);
    try {
      const val = evaluateMathExpression(expr, angleMode);
      const resStr = String(val);
      setHistory((prev) => [{ expr, res: resStr }, ...prev].slice(0, 6));
      setExpr(resStr);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid expression.');
    }
  };

  const sciKeys = ['sin(', 'cos(', 'tan(', 'log(', 'ln(', 'sqrt(', '(', ')', '^', 'pi', 'e', '!'];
  const basicKeys = ['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '%', '+'];

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4 space-y-2">
        {scientific && (
          <div className="flex justify-end gap-1">
            {(['deg', 'rad'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setAngleMode(m)}
                className={`px-2.5 py-1 text-xs rounded-md font-medium cursor-pointer ${
                  angleMode === m ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-[#152038]'
                }`}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        <input
          type="text"
          value={expr}
          onChange={(e) => { setExpr(e.target.value); setError(null); }}
          onKeyDown={(e) => { if (e.key === 'Enter') evaluate(); }}
          placeholder="0"
          aria-label="Calculator expression"
          className="w-full bg-transparent text-right font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white focus:outline-none tabular-nums"
        />
      </div>

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      {scientific && (
        <div className="grid grid-cols-4 gap-2">
          {sciKeys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => append(k)}
              className="h-10 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0F172A] text-xs font-mono font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/60 cursor-pointer"
            >
              {k}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-4 gap-2">
        <button type="button" onClick={() => { setExpr(''); setError(null); }} className="col-span-2 h-12 rounded-lg border border-red-500/30 bg-red-500/10 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-500/20 cursor-pointer">
          Clear
        </button>
        <button type="button" onClick={() => setExpr((p) => p.slice(0, -1))} className="h-12 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/50 cursor-pointer">
          ⌫
        </button>
        <button type="button" onClick={evaluate} className="h-12 rounded-lg bg-blue-600 hover:bg-blue-700 text-lg font-semibold text-white cursor-pointer">
          =
        </button>
        {basicKeys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => append(k)}
            className="h-12 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] hover:bg-slate-100 dark:hover:bg-[#152038] text-base font-medium font-mono text-slate-900 dark:text-slate-100 cursor-pointer"
          >
            {k === '*' ? '×' : k === '/' ? '÷' : k}
          </button>
        ))}
      </div>

      {history.length > 0 && (
        <div className="pt-3 border-t border-slate-200 dark:border-[#1B263B] space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Recent Calculations</p>
          {history.map((h, i) => (
            <div key={i} className="flex justify-between text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
              <span>{h.expr}</span>
              <span className="font-semibold text-slate-900 dark:text-white">= {h.res}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 2. Percentage Calculator
function PercentageCalcTool() {
  const [x1, setX1] = useState('15');
  const [y1, setY1] = useState('200');
  const [x2, setX2] = useState('45');
  const [y2, setY2] = useState('180');
  const [a3, setA3] = useState('100');
  const [b3, setB3] = useState('135');

  const r1 = (Number(x1) / 100) * Number(y1);
  const r2 = Number(y2) !== 0 ? (Number(x2) / Number(y2)) * 100 : 0;
  const r3 = Number(a3) !== 0 ? ((Number(b3) - Number(a3)) / Number(a3)) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] p-4 grid gap-3 sm:grid-cols-4 items-center">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">What is X% of Y?</span>
        <input type="number" value={x1} onChange={(e) => setX1(e.target.value)} className={inputCls} placeholder="%" />
        <input type="number" value={y1} onChange={(e) => setY1(e.target.value)} className={inputCls} placeholder="Value" />
        <p className="text-right font-mono text-lg font-bold text-blue-600 dark:text-blue-400 tabular-nums">{Number.isFinite(r1) ? r1.toLocaleString(undefined, { maximumFractionDigits: 4 }) : '—'}</p>
      </div>
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] p-4 grid gap-3 sm:grid-cols-4 items-center">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">X is what % of Y?</span>
        <input type="number" value={x2} onChange={(e) => setX2(e.target.value)} className={inputCls} />
        <input type="number" value={y2} onChange={(e) => setY2(e.target.value)} className={inputCls} />
        <p className="text-right font-mono text-lg font-bold text-blue-600 dark:text-blue-400 tabular-nums">{Number.isFinite(r2) ? `${r2.toFixed(2)}%` : '—'}</p>
      </div>
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] p-4 grid gap-3 sm:grid-cols-4 items-center">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">% change (from → to)</span>
        <input type="number" value={a3} onChange={(e) => setA3(e.target.value)} className={inputCls} />
        <input type="number" value={b3} onChange={(e) => setB3(e.target.value)} className={inputCls} />
        <p className="text-right font-mono text-lg font-bold text-blue-600 dark:text-blue-400 tabular-nums">{Number.isFinite(r3) ? `${r3 > 0 ? '+' : ''}${r3.toFixed(2)}%` : '—'}</p>
      </div>
    </div>
  );
}

// 3. Discount Calculator
function DiscountCalcTool() {
  const [price, setPrice] = useState('5000');
  const [discount, setDiscount] = useState('20');
  const [tax, setTax] = useState('0');

  const p = Math.max(0, Number(price) || 0);
  const d = Math.max(0, Math.min(100, Number(discount) || 0));
  const t = Math.max(0, Number(tax) || 0);
  const savings = (p * d) / 100;
  const afterDisc = p - savings;
  const taxAmt = (afterDisc * t) / 100;
  const finalPrice = afterDisc + taxAmt;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Original Price<input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Discount (%)<input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Optional Tax (%)<input type="number" value={tax} onChange={(e) => setTax(e.target.value)} className={inputCls} /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">You Save</p><p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{savings.toFixed(2)}</p></div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Tax Amount</p><p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{taxAmt.toFixed(2)}</p></div>
        <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-4"><p className="text-xs text-blue-700 dark:text-blue-300">Final Payable</p><p className="mt-1 text-2xl font-bold text-blue-700 dark:text-blue-300 tabular-nums">{finalPrice.toFixed(2)}</p></div>
      </div>
    </div>
  );
}

// 4. GST Calculator
function GstCalcTool() {
  const [amount, setAmount] = useState('10000');
  const [rate, setRate] = useState('18');
  const [mode, setMode] = useState<'exclusive' | 'inclusive'>('exclusive');

  const amt = Math.max(0, Number(amount) || 0);
  const r = Math.max(0, Number(rate) || 0);
  const net = mode === 'exclusive' ? amt : amt / (1 + r / 100);
  const gst = mode === 'exclusive' ? (amt * r) / 100 : amt - net;
  const gross = mode === 'exclusive' ? amt + gst : amt;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setMode('exclusive')} className={mode === 'exclusive' ? btnPrimary : 'rounded-lg border border-slate-200 dark:border-[#1B263B] px-4 py-2 text-sm cursor-pointer'}>Add GST (Exclusive)</button>
        <button type="button" onClick={() => setMode('inclusive')} className={mode === 'inclusive' ? btnPrimary : 'rounded-lg border border-slate-200 dark:border-[#1B263B] px-4 py-2 text-sm cursor-pointer'}>Remove GST (Inclusive)</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Amount<input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} /></label>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">GST Rate (%)</label>
          <div className="flex gap-2">
            <input type="number" value={rate} onChange={(e) => setRate(e.target.value)} className={inputCls} />
            {[5, 15, 17, 18].map((preset) => (
              <button key={preset} type="button" onClick={() => setRate(String(preset))} className="px-2.5 rounded-lg border border-slate-200 dark:border-[#1B263B] text-xs font-medium hover:border-blue-500 cursor-pointer tabular-nums">
                {preset}%
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Net Amount (Excl. Tax)</p><p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{net.toFixed(2)}</p></div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">GST Amount ({r}%)</p><p className="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400 tabular-nums">{gst.toFixed(2)}</p></div>
        <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-4"><p className="text-xs text-blue-700 dark:text-blue-300">Gross Total (Incl. Tax)</p><p className="mt-1 text-2xl font-bold text-blue-700 dark:text-blue-300 tabular-nums">{gross.toFixed(2)}</p></div>
      </div>
    </div>
  );
}

// 5. Age & Date Difference Calculators
function AgeCalcTool() {
  const [dob, setDob] = useState('2000-01-15');
  const [asOf, setAsOf] = useState(() => new Date().toISOString().slice(0, 10));

  const res = useMemo(() => {
    const start = new Date(`${dob}T00:00:00`);
    const end = new Date(`${asOf}T00:00:00`);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return null;
    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();
    if (days < 0) {
      months--;
      const prevMonthDays = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
      days += prevMonthDays;
    }
    if (months < 0) { years--; months += 12; }
    const totalDays = Math.floor((end.getTime() - start.getTime()) / 86400000);
    const nextBday = new Date(end.getFullYear(), start.getMonth(), start.getDate());
    if (nextBday < end) nextBday.setFullYear(end.getFullYear() + 1);
    const daysToBday = Math.ceil((nextBday.getTime() - end.getTime()) / 86400000);
    return { years, months, days, totalDays, weeks: Math.floor(totalDays / 7), totalMonths: years * 12 + months, daysToBday };
  }, [dob, asOf]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Date of Birth<input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Calculate Age As Of<input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className={inputCls} /></label>
      </div>
      {!res ? (
        <StatusBanner variant="warning">Ensure the reference date is on or after the date of birth.</StatusBanner>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-4"><p className="text-xs text-blue-700 dark:text-blue-300">Exact Age</p><p className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">{res.years}y {res.months}m {res.days}d</p></div>
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Total Days</p><p className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">{res.totalDays.toLocaleString()}</p></div>
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Total Weeks</p><p className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">{res.weeks.toLocaleString()}</p></div>
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Next Birthday In</p><p className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">{res.daysToBday} days</p></div>
        </div>
      )}
    </div>
  );
}

function DateDiffTool() {
  const [startStr, setStartStr] = useState('2026-01-01');
  const [endStr, setEndStr] = useState(() => new Date().toISOString().slice(0, 10));

  const res = useMemo(() => {
    const a = new Date(`${startStr}T00:00:00`);
    const b = new Date(`${endStr}T00:00:00`);
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
    const [s, e] = a <= b ? [a, b] : [b, a];
    const totalDays = Math.round((e.getTime() - s.getTime()) / 86400000);
    let weekdays = 0;
    const cur = new Date(s);
    while (cur < e) {
      const dow = cur.getDay();
      if (dow !== 0 && dow !== 6) weekdays++;
      cur.setDate(cur.getDate() + 1);
      if (totalDays > 40000) break;
    }
    return { totalDays, weeks: (totalDays / 7).toFixed(2), hours: totalDays * 24, weekdays: totalDays > 40000 ? '—' : weekdays.toLocaleString() };
  }, [startStr, endStr]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Start Date<input type="date" value={startStr} onChange={(e) => setStartStr(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">End Date<input type="date" value={endStr} onChange={(e) => setEndStr(e.target.value)} className={inputCls} /></label>
      </div>
      {res && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-4"><p className="text-xs text-blue-700 dark:text-blue-300">Total Days</p><p className="mt-1 text-2xl font-bold tabular-nums">{res.totalDays.toLocaleString()}</p></div>
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Weeks</p><p className="mt-1 text-2xl font-bold tabular-nums">{res.weeks}</p></div>
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Hours</p><p className="mt-1 text-2xl font-bold tabular-nums">{res.hours.toLocaleString()}</p></div>
          <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Weekdays (Mon–Fri)</p><p className="mt-1 text-2xl font-bold tabular-nums">{res.weekdays}</p></div>
        </div>
      )}
    </div>
  );
}

// 6. Time Calculator
function TimeCalcTool() {
  const [op, setOp] = useState<'add' | 'sub'>('add');
  const [h1, setH1] = useState('2'); const [m1, setM1] = useState('45'); const [s1, setS1] = useState('30');
  const [h2, setH2] = useState('1'); const [m2, setM2] = useState('30'); const [s2, setS2] = useState('45');

  const t1 = (Number(h1) || 0) * 3600 + (Number(m1) || 0) * 60 + (Number(s1) || 0);
  const t2 = (Number(h2) || 0) * 3600 + (Number(m2) || 0) * 60 + (Number(s2) || 0);
  const totalSec = op === 'add' ? t1 + t2 : t1 - t2;
  const sign = totalSec < 0 ? '-' : '';
  const abs = Math.abs(totalSec);
  const days = Math.floor(abs / 86400);
  const hrs = Math.floor((abs % 86400) / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = Math.floor(abs % 60);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1 text-xs text-slate-500">Hours (1)<input type="number" value={h1} onChange={(e) => setH1(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs text-slate-500">Minutes (1)<input type="number" value={m1} onChange={(e) => setM1(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs text-slate-500">Seconds (1)<input type="number" value={s1} onChange={(e) => setS1(e.target.value)} className={inputCls} /></label>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setOp('add')} className={op === 'add' ? btnPrimary : 'rounded-lg border border-slate-200 dark:border-[#1B263B] px-4 py-2 text-sm cursor-pointer'}>+ Add</button>
        <button type="button" onClick={() => setOp('sub')} className={op === 'sub' ? btnPrimary : 'rounded-lg border border-slate-200 dark:border-[#1B263B] px-4 py-2 text-sm cursor-pointer'}>− Subtract</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1 text-xs text-slate-500">Hours (2)<input type="number" value={h2} onChange={(e) => setH2(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs text-slate-500">Minutes (2)<input type="number" value={m2} onChange={(e) => setM2(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs text-slate-500">Seconds (2)<input type="number" value={s2} onChange={(e) => setS2(e.target.value)} className={inputCls} /></label>
      </div>
      <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-5 text-center">
        <p className="text-xs text-blue-700 dark:text-blue-300">Normalized Duration</p>
        <p className="mt-1 font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
          {sign}{days > 0 ? `${days}d ` : ''}{hrs}h {mins}m {secs}s
        </p>
        <p className="mt-1 text-xs text-slate-500 tabular-nums">Total seconds: {totalSec.toLocaleString()}</p>
      </div>
    </div>
  );
}

export default function CalculatorToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'basic-calculator':
      return <CalculatorPadTool scientific={false} />;
    case 'scientific-calculator':
      return <CalculatorPadTool scientific={true} />;
    case 'percentage-calculator':
      return <PercentageCalcTool />;
    case 'discount-calculator':
      return <DiscountCalcTool />;
    case 'gst-calculator':
      return <GstCalcTool />;
    case 'age-calculator':
      return <AgeCalcTool />;
    case 'date-difference-calculator':
      return <DateDiffTool />;
    case 'time-calculator':
      return <TimeCalcTool />;
    default:
      return <CalculatorPadTool scientific={false} />;
  }
}
