import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { triggerTextDownload } from '../../../utils/format';
import { CopyButton } from '../../ui/CopyButton';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';
const textareaCls =
  'w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-3.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our', 'out',
  'with', 'that', 'this', 'from', 'have', 'has', 'been', 'will', 'your', 'into', 'than', 'then', 'them',
  'they', 'what', 'when', 'where', 'which', 'about', 'would', 'there', 'their', 'could', 'also', 'more',
]);

// 1. Meta Tag Generator & Open Graph Preview
function MetaAndOgTool({ mode }: { mode: 'meta' | 'og' }) {
  const [title, setTitle] = useState('SmartTools PK – Free Online Utilities');
  const [description, setDescription] = useState('Convert images, edit PDFs, format JSON, calculate GST, and optimize SEO right inside your browser.');
  const [url, setUrl] = useState('https://smarttools-pk-n1a7.vercel.app');
  const [image, setImage] = useState('');
  const [author, setAuthor] = useState('SmartTools PK');
  const [robots, setRobots] = useState('index, follow');

  const code = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${robots}" />`,
    author ? `<meta name="author" content="${author}" />` : '',
    url ? `<link rel="canonical" href="${url}" />` : '',
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    url ? `<meta property="og:url" content="${url}" />` : '',
    image ? `<meta property="og:image" content="${image}" />` : '',
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
  ].filter(Boolean).join('\n');

  let domain = 'example.com';
  try { domain = new URL(url).hostname; } catch { /* ignore */ }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Page Title ({title.length}/60)
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Canonical URL
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} className={inputCls} />
        </label>
        <label className="sm:col-span-2 space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          Meta Description ({description.length}/160)
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={textareaCls} />
        </label>
        {mode === 'meta' && (
          <>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Author
              <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} className={inputCls} />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Robots Directive
              <select value={robots} onChange={(e) => setRobots(e.target.value)} className={inputCls}>
                <option value="index, follow">index, follow</option>
                <option value="noindex, follow">noindex, follow</option>
                <option value="noindex, nofollow">noindex, nofollow</option>
              </select>
            </label>
          </>
        )}
        <label className="sm:col-span-2 space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          OG Image URL (optional)
          <input type="url" value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." className={inputCls} />
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] p-5 space-y-1.5">
          <p className="text-xs text-slate-500">{mode === 'og' ? 'Social Card Preview' : 'Search Snippet Preview'}</p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400 truncate">{domain}</p>
          <p className="text-lg font-medium text-blue-600 dark:text-blue-400 leading-snug">{title || 'Page Title'}</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">{description}</p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Generated HTML Tags</span>
            <CopyButton value={code} label="Copy HTML" size="xs" />
          </div>
          <pre className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-3.5 font-mono text-[11px] overflow-x-auto text-slate-800 dark:text-slate-200">{code}</pre>
        </div>
      </div>
    </div>
  );
}

// 2. Meta Title Checker
function MetaTitleCheckerTool() {
  const [title, setTitle] = useState('SmartTools PK – Free Online Utilities');
  const chars = title.length;
  const estPx = Math.round(title.split('').reduce((sum, ch) => sum + (/[WMGDOQ]/.test(ch) ? 12 : /[ilj.,:'!]/.test(ch) ? 4 : /[A-Z]/.test(ch) ? 9.5 : 7.8), 0));
  const ok = chars >= 30 && chars <= 60;

  return (
    <div className="space-y-5">
      <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="Enter your SEO title tag..." />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Character Length</p><p className="mt-1 text-2xl font-bold tabular-nums">{chars} / 60</p></div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Est. Pixel Width</p><p className="mt-1 text-2xl font-bold tabular-nums">{estPx} / 580 px</p></div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4"><p className="text-xs text-slate-500">Guideline Status</p><p className={`mt-1 text-lg font-bold ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}`}>{chars < 30 ? 'Too short' : chars > 60 ? 'May truncate' : 'Ideal range'}</p></div>
      </div>
    </div>
  );
}

// 3. Meta Description Generator
function MetaDescGenTool() {
  const [topic, setTopic] = useState('Online PDF Merger');
  const [keyword, setKeyword] = useState('merge PDF files');
  const [benefit, setBenefit] = useState('no server uploads, completely free in your browser');
  const [cta, setCta] = useState('Combine your documents in seconds.');

  const draft = `${topic}: easily ${keyword} with ${benefit}. ${cta}`;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Page Topic<input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} className={inputCls} /></label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Target Keyword<input type="text" value={keyword} onChange={(e) => setKeyword(e.target.value)} className={inputCls} /></label>
        <label className="sm:col-span-2 space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Key Benefit<input type="text" value={benefit} onChange={(e) => setBenefit(e.target.value)} className={inputCls} /></label>
        <label className="sm:col-span-2 space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Call to Action<input type="text" value={cta} onChange={(e) => setCta(e.target.value)} className={inputCls} /></label>
      </div>
      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4 space-y-2">
        <div className="flex justify-between text-xs">
          <span className={draft.length >= 120 && draft.length <= 160 ? 'text-emerald-600 dark:text-emerald-400 font-medium tabular-nums' : 'text-amber-500 tabular-nums'}>
            {draft.length} characters (target: 120–160)
          </span>
          <CopyButton value={draft} size="xs" />
        </div>
        <p className="text-sm text-slate-900 dark:text-slate-100">{draft}</p>
      </div>
    </div>
  );
}

// 4. Robots.txt Generator
function RobotsTxtTool() {
  const [allowAll, setAllowAll] = useState(true);
  const [disallow, setDisallow] = useState('/admin/\n/private/');
  const [sitemap, setSitemap] = useState('https://smarttools-pk-n1a7.vercel.app/sitemap.xml');

  const content = [
    'User-agent: *',
    allowAll ? 'Allow: /' : 'Disallow: /',
    ...disallow.split('\n').map((l) => l.trim()).filter(Boolean).map((p) => `Disallow: ${p}`),
    sitemap.trim() ? `\nSitemap: ${sitemap.trim()}` : '',
  ].filter(Boolean).join('\n');

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={allowAll} onChange={(e) => setAllowAll(e.target.checked)} className="accent-blue-600 w-4 h-4" />
            Allow crawlers by default
          </label>
          <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Disallow Paths (one per line)
            <textarea value={disallow} onChange={(e) => setDisallow(e.target.value)} rows={4} className={`${textareaCls} font-mono text-xs`} />
          </label>
          <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Sitemap URL
            <input type="url" value={sitemap} onChange={(e) => setSitemap(e.target.value)} className={inputCls} />
          </label>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-xs font-medium text-slate-500">robots.txt</span>
            <div className="flex gap-2">
              <CopyButton value={content} size="xs" />
              <button type="button" onClick={() => triggerTextDownload(content, 'robots.txt')} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1B263B] px-2.5 py-1 text-xs cursor-pointer"><Download className="w-3.5 h-3.5" /> Download</button>
            </div>
          </div>
          <pre className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4 font-mono text-xs text-slate-800 dark:text-slate-200 min-h-[180px]">{content}</pre>
        </div>
      </div>
    </div>
  );
}

// 5. XML Sitemap Generator
function XmlSitemapTool() {
  const [urls, setUrls] = useState('https://example.com/\nhttps://example.com/about\nhttps://example.com/contact');
  const [freq, setFreq] = useState('weekly');
  const [priority, setPriority] = useState('0.8');

  const today = new Date().toISOString().slice(0, 10);
  const xml = useMemo(() => {
    const valid = urls.split('\n').map((u) => u.trim()).filter((u) => /^https?:\/\//i.test(u));
    const entries = valid.map((u) => {
      const esc = u.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `  <url>\n    <loc>${esc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
    }).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
  }, [urls, freq, priority, today]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Page URLs (one https:// URL per line)
            <textarea value={urls} onChange={(e) => setUrls(e.target.value)} rows={7} className={`${textareaCls} font-mono text-xs`} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-500">Change Freq<select value={freq} onChange={(e) => setFreq(e.target.value)} className={inputCls}><option value="daily">daily</option><option value="weekly">weekly</option><option value="monthly">monthly</option><option value="yearly">yearly</option></select></label>
            <label className="space-y-1 text-xs text-slate-500">Priority<select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputCls}><option value="1.0">1.0</option><option value="0.8">0.8</option><option value="0.6">0.6</option><option value="0.5">0.5</option></select></label>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-xs font-medium text-slate-500">sitemap.xml</span>
            <div className="flex gap-2">
              <CopyButton value={xml} size="xs" />
              <button type="button" onClick={() => triggerTextDownload(xml, 'sitemap.xml', 'application/xml')} className={btnPrimary}><Download className="w-3.5 h-3.5" /> Download</button>
            </div>
          </div>
          <pre className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-3.5 font-mono text-[11px] overflow-x-auto max-h-72 text-slate-800 dark:text-slate-200">{xml}</pre>
        </div>
      </div>
    </div>
  );
}

// 6. Keyword Density Analyzer
function KeywordDensityTool() {
  const [text, setText] = useState('');
  const [skipStop, setSkipStop] = useState(true);
  const [n, setN] = useState<1 | 2 | 3>(1);

  const rows = useMemo(() => {
    const words = text.toLowerCase().match(/[a-z0-9]+/g) || [];
    const filtered = n === 1 && skipStop ? words.filter((w) => w.length > 2 && !STOP_WORDS.has(w)) : words;
    const total = Math.max(1, filtered.length - n + 1);
    const counts = new Map<string, number>();
    for (let i = 0; i <= filtered.length - n; i++) {
      const phrase = filtered.slice(i, i + n).join(' ');
      counts.set(phrase, (counts.get(phrase) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([phrase, count]) => ({ phrase, count, pct: ((count / total) * 100).toFixed(2) }));
  }, [text, skipStop, n]);

  return (
    <div className="space-y-5">
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste article content to inspect keyword frequency..." rows={7} className={textareaCls} />
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex gap-1.5">
          {([1, 2, 3] as const).map((k) => (
            <button key={k} type="button" onClick={() => setN(k)} className={n === k ? btnPrimary : 'rounded-lg border border-slate-200 dark:border-[#1B263B] px-3 py-1.5 text-xs cursor-pointer'}>
              {k}-Word
            </button>
          ))}
        </div>
        {n === 1 && (
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={skipStop} onChange={(e) => setSkipStop(e.target.checked)} className="accent-blue-600 w-4 h-4" />
            Exclude common stop words
          </label>
        )}
      </div>
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1B263B]">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#0A101D] text-xs text-slate-500">
              <tr><th className="px-4 py-2.5 text-left">Keyword / Phrase</th><th className="px-4 py-2.5 text-right">Count</th><th className="px-4 py-2.5 text-right">Density</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1B263B]">
              {rows.map((r) => (
                <tr key={r.phrase}>
                  <td className="px-4 py-2 font-mono text-xs text-slate-900 dark:text-slate-100">{r.phrase}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-slate-600 dark:text-slate-300">{r.count}</td>
                  <td className="px-4 py-2 text-right tabular-nums font-medium text-blue-600 dark:text-blue-400">{r.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 7. Canonical URL Generator
function CanonicalUrlTool() {
  const [raw, setRaw] = useState('https://example.com/blog/post/?utm_source=social&fbclid=123#section');
  const [stripTrailing, setStripTrailing] = useState(true);

  const cleaned = useMemo(() => {
    try {
      const u = new URL(raw.trim());
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref'].forEach((k) => u.searchParams.delete(k));
      u.hash = '';
      if (stripTrailing && u.pathname.length > 1 && u.pathname.endsWith('/')) u.pathname = u.pathname.slice(0, -1);
      return u.toString();
    } catch {
      return '';
    }
  }, [raw, stripTrailing]);

  const tag = cleaned ? `<link rel="canonical" href="${cleaned}" />` : '';

  return (
    <div className="space-y-5">
      <input type="url" value={raw} onChange={(e) => setRaw(e.target.value)} className={`${inputCls} font-mono`} placeholder="https://example.com/page?utm_source=..." />
      <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={stripTrailing} onChange={(e) => setStripTrailing(e.target.checked)} className="accent-blue-600 w-4 h-4" />
        Remove trailing slash
      </label>
      {tag && (
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-4 flex flex-wrap items-center justify-between gap-3">
          <code className="font-mono text-xs text-slate-900 dark:text-slate-100 break-all">{tag}</code>
          <CopyButton value={tag} size="xs" />
        </div>
      )}
    </div>
  );
}

export default function SeoToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'meta-tag-generator':
      return <MetaAndOgTool mode="meta" />;
    case 'open-graph-preview':
      return <MetaAndOgTool mode="og" />;
    case 'meta-title-checker':
      return <MetaTitleCheckerTool />;
    case 'meta-description-generator':
      return <MetaDescGenTool />;
    case 'robots-txt-generator':
      return <RobotsTxtTool />;
    case 'xml-sitemap-generator':
      return <XmlSitemapTool />;
    case 'keyword-density-analyzer':
      return <KeywordDensityTool />;
    case 'canonical-url-generator':
      return <CanonicalUrlTool />;
    default:
      return <MetaAndOgTool mode="meta" />;
  }
}
