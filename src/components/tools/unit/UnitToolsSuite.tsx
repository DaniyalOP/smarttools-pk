import { ArrowLeftRight } from 'lucide-react';
import { useEffect, useState } from 'react';

type UnitCat = 'length' | 'weight' | 'temperature' | 'speed' | 'volume' | 'data';

const UNIT_DEFS: Record<Exclude<UnitCat, 'temperature'>, { label: string; units: Record<string, { label: string; toBase: number }> }> = {
  length: {
    label: 'Length',
    units: {
      m: { label: 'Meters (m)', toBase: 1 },
      km: { label: 'Kilometers (km)', toBase: 1000 },
      cm: { label: 'Centimeters (cm)', toBase: 0.01 },
      mm: { label: 'Millimeters (mm)', toBase: 0.001 },
      mi: { label: 'Miles (mi)', toBase: 1609.344 },
      yd: { label: 'Yards (yd)', toBase: 0.9144 },
      ft: { label: 'Feet (ft)', toBase: 0.3048 },
      in: { label: 'Inches (in)', toBase: 0.0254 },
    },
  },
  weight: {
    label: 'Weight / Mass',
    units: {
      kg: { label: 'Kilograms (kg)', toBase: 1 },
      g: { label: 'Grams (g)', toBase: 0.001 },
      mg: { label: 'Milligrams (mg)', toBase: 1e-6 },
      t: { label: 'Metric Tons (t)', toBase: 1000 },
      lb: { label: 'Pounds (lbs)', toBase: 0.45359237 },
      oz: { label: 'Ounces (oz)', toBase: 0.028349523125 },
    },
  },
  speed: {
    label: 'Speed',
    units: {
      kmh: { label: 'km/h', toBase: 1 / 3.6 },
      mph: { label: 'mph', toBase: 0.44704 },
      ms: { label: 'm/s', toBase: 1 },
      kn: { label: 'Knots (kn)', toBase: 0.514444 },
      fps: { label: 'ft/s', toBase: 0.3048 },
    },
  },
  volume: {
    label: 'Volume',
    units: {
      l: { label: 'Liters (L)', toBase: 1 },
      ml: { label: 'Milliliters (mL)', toBase: 0.001 },
      us_gal: { label: 'US Gallons', toBase: 3.785411784 },
      uk_gal: { label: 'UK Imperial Gallons', toBase: 4.54609 },
      cup: { label: 'US Cups', toBase: 0.2365882365 },
    },
  },
  data: {
    label: 'Data Storage',
    units: {
      b: { label: 'Bytes (B)', toBase: 1 },
      kb: { label: 'KB (1000)', toBase: 1e3 },
      mb: { label: 'MB (1000²)', toBase: 1e6 },
      gb: { label: 'GB (1000³)', toBase: 1e9 },
      tb: { label: 'TB (1000⁴)', toBase: 1e12 },
      kib: { label: 'KiB (1024)', toBase: 1024 },
      mib: { label: 'MiB (1024²)', toBase: 1024 ** 2 },
      gib: { label: 'GiB (1024³)', toBase: 1024 ** 3 },
      tib: { label: 'TiB (1024⁴)', toBase: 1024 ** 4 },
    },
  },
};

function convertTemp(val: number, from: string, to: string): number {
  let c = val;
  if (from === 'f') c = ((val - 32) * 5) / 9;
  else if (from === 'k') c = val - 273.15;
  if (to === 'c') return c;
  if (to === 'f') return (c * 9) / 5 + 32;
  return c + 273.15;
}

function getDefaults(slug: string): { cat: UnitCat; from: string; to: string; val: string } {
  switch (slug) {
    case 'meters-to-feet': return { cat: 'length', from: 'm', to: 'ft', val: '10' };
    case 'feet-to-meters': return { cat: 'length', from: 'ft', to: 'm', val: '10' };
    case 'kilometers-to-miles': return { cat: 'length', from: 'km', to: 'mi', val: '10' };
    case 'length-converter': return { cat: 'length', from: 'm', to: 'ft', val: '1' };
    case 'celsius-to-fahrenheit': return { cat: 'temperature', from: 'c', to: 'f', val: '25' };
    case 'fahrenheit-to-celsius': return { cat: 'temperature', from: 'f', to: 'c', val: '77' };
    case 'temperature-converter': return { cat: 'temperature', from: 'c', to: 'f', val: '0' };
    case 'kg-to-pounds': return { cat: 'weight', from: 'kg', to: 'lb', val: '10' };
    case 'pounds-to-kg': return { cat: 'weight', from: 'lb', to: 'kg', val: '10' };
    case 'weight-converter': return { cat: 'weight', from: 'kg', to: 'lb', val: '1' };
    case 'liters-to-gallons': return { cat: 'volume', from: 'l', to: 'us_gal', val: '10' };
    case 'speed-converter': return { cat: 'speed', from: 'kmh', to: 'mph', val: '100' };
    case 'data-storage-converter':
    case 'bytes-to-kb-mb-gb': return { cat: 'data', from: 'b', to: 'mb', val: '1048576' };
    default: return { cat: 'length', from: 'm', to: 'ft', val: '1' };
  }
}

const formatNum = (n: number) => {
  if (!Number.isFinite(n)) return '—';
  if (Math.abs(n) !== 0 && (Math.abs(n) < 1e-6 || Math.abs(n) > 1e12)) return n.toExponential(6);
  return parseFloat(n.toFixed(6)).toLocaleString(undefined, { maximumFractionDigits: 6 });
};

const inputCls =
  'h-11 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none';

export default function UnitToolsSuite({ slug }: { slug: string }) {
  const init = getDefaults(slug);
  const [cat, setCat] = useState<UnitCat>(init.cat);
  const [from, setFrom] = useState(init.from);
  const [to, setTo] = useState(init.to);
  const [amount, setAmount] = useState(init.val);

  useEffect(() => {
    const next = getDefaults(slug);
    setCat(next.cat);
    setFrom(next.from);
    setTo(next.to);
    setAmount(next.val);
  }, [slug]);

  const numeric = Number(amount);
  const tempUnits = { c: 'Celsius (°C)', f: 'Fahrenheit (°F)', k: 'Kelvin (K)' };

  const unitEntries =
    cat === 'temperature'
      ? Object.entries(tempUnits).map(([k, label]) => [k, label] as const)
      : Object.entries(UNIT_DEFS[cat].units).map(([k, v]) => [k, v.label] as const);

  const result = Number.isFinite(numeric)
    ? cat === 'temperature'
      ? convertTemp(numeric, from, to)
      : (numeric * (UNIT_DEFS[cat].units[from]?.toBase ?? 1)) / (UNIT_DEFS[cat].units[to]?.toBase ?? 1)
    : NaN;

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  return (
    <div className="space-y-6">
      {slug === 'unit-converter' && (
        <div className="flex flex-wrap gap-2">
          {(['length', 'weight', 'temperature', 'speed', 'volume', 'data'] as UnitCat[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCat(c);
                if (c === 'temperature') { setFrom('c'); setTo('f'); }
                else {
                  const keys = Object.keys(UNIT_DEFS[c].units);
                  setFrom(keys[0]);
                  setTo(keys[1]);
                }
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium capitalize transition-colors cursor-pointer ${
                cat === c ? 'bg-blue-600 text-white' : 'border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] text-slate-700 dark:text-slate-200'
              }`}
            >
              {c === 'data' ? 'Data Storage' : c}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] items-end">
        <div className="space-y-3">
          <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            From Unit
            <select value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls}>
              {unitEntries.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputCls} font-mono text-base font-semibold`} aria-label="Input value" />
        </div>

        <button
          type="button"
          onClick={swap}
          aria-label="Swap units"
          className="mx-auto mb-1 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] text-slate-600 dark:text-slate-300 hover:border-blue-500 cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>

        <div className="space-y-3">
          <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            To Unit
            <select value={to} onChange={(e) => setTo(e.target.value)} className={inputCls}>
              {unitEntries.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <div className="flex h-11 items-center rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 font-mono text-base font-bold text-blue-700 dark:text-blue-300 tabular-nums">
            {formatNum(result)}
          </div>
        </div>
      </div>

      {/* All Equivalent Units Table */}
      <div className="pt-2">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">All Equivalents</h3>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {unitEntries.map(([k, label]) => {
            const val = Number.isFinite(numeric)
              ? cat === 'temperature'
                ? convertTemp(numeric, from, k)
                : (numeric * (UNIT_DEFS[cat].units[from]?.toBase ?? 1)) / (UNIT_DEFS[cat].units[k]?.toBase ?? 1)
              : NaN;
            return (
              <div key={k} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D] px-3.5 py-2.5 text-xs">
                <span className="text-slate-500 dark:text-slate-400">{label}</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">{formatNum(val)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
