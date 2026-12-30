import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Camera,
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  Lock,
  MessageCircle,
  PenTool,
  Share2,
  Smartphone,
  Volume2,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ToolCard } from '../components/ui/ToolCard';
import { ToolSearchBar } from '../components/ui/ToolSearchBar';
import { CATEGORIES } from '../data/categories';
import { HOMEPAGE_FAQS } from '../data/faqs';
import {
  getPopularTools,
  getPrimaryUniqueTools,
  getToolsByCategory,
} from '../data/tools';
import { applySeo } from '../utils/seo';

type ShowcaseGroup = 'all' | 'docs' | 'money' | 'media';

const POWERHOUSE_TOOLS = [
  {
    slug: 'invoice-generator',
    group: 'docs' as const,
    icon: FileSpreadsheet,
    accent: 'text-emerald-500 dark:text-emerald-400',
    title: 'Invoice & Receipt Maker',
    desc: 'Create PKR / USD business invoices with logo, GST, JazzCash/IBAN notes, and instant PDF print.',
    meta: 'Business · Print PDF',
  },
  {
    slug: 'resume-builder',
    group: 'docs' as const,
    icon: FileCheck2,
    accent: 'text-amber-500 dark:text-amber-400',
    title: 'CV / Resume Builder',
    desc: 'Build a modern, ATS-friendly CV with 3 clean themes, photo upload, live preview, and PDF export.',
    meta: 'Jobs · 3 Themes',
  },
  {
    slug: 'passport-photo-maker',
    group: 'media' as const,
    icon: Camera,
    accent: 'text-sky-500 dark:text-sky-400',
    title: 'Passport Photo Maker',
    desc: 'Turn any selfie into CNIC / Passport / US Visa size and auto-tile 6–8 copies on a 4×6" print sheet.',
    meta: '300 DPI · Print Sheet',
  },
  {
    slug: 'signature-maker',
    group: 'docs' as const,
    icon: PenTool,
    accent: 'text-rose-500 dark:text-rose-400',
    title: 'Signature Maker (PNG)',
    desc: 'Draw smoothly or type in cursive script fonts and download a crisp transparent signature PNG.',
    meta: 'Transparent · Ready for PDF',
  },
  {
    slug: 'salary-zakat-calculator',
    group: 'money' as const,
    icon: Calculator,
    accent: 'text-teal-500 dark:text-teal-400',
    title: 'Salary Tax & Zakat',
    desc: 'Estimate Pakistan salaried income tax & take-home pay, or calculate 2.5% Zakat with Gold/Silver Nisab.',
    meta: 'Finance · PKR',
  },
  {
    slug: 'loan-emi-calculator',
    group: 'money' as const,
    icon: Calculator,
    accent: 'text-amber-500 dark:text-amber-400',
    title: 'Loan / EMI Calculator',
    desc: 'Calculate monthly installments, total markup, and download a full month-by-month CSV schedule.',
    meta: 'Finance · CSV Export',
  },
  {
    slug: 'whatsapp-link-generator',
    group: 'media' as const,
    icon: MessageCircle,
    accent: 'text-emerald-500 dark:text-emerald-400',
    title: 'WhatsApp Direct & QR',
    desc: 'Message numbers without saving contacts and download scan-to-chat QR codes for your shop.',
    meta: 'Business · QR Code',
  },
  {
    slug: 'social-media-resizer',
    group: 'media' as const,
    icon: Share2,
    accent: 'text-orange-500 dark:text-orange-400',
    title: 'Social Media Resizer',
    desc: 'Resize 1 photo into YouTube, Instagram, Story/TikTok, Facebook, LinkedIn & X sizes in one ZIP.',
    meta: '6 Sizes · ZIP Pack',
  },
  {
    slug: 'urdu-text-to-speech',
    group: 'media' as const,
    icon: Volume2,
    accent: 'text-teal-500 dark:text-teal-400',
    title: 'Urdu Text to Speech',
    desc: 'Convert 10,000+ words of Urdu text into speech with RTL editing and downloadable WAV audio.',
    meta: '10,000+ Words · WAV',
  },
];

const WHY_ITEMS = [
  {
    icon: Lock,
    title: 'Private by Default',
    text: 'Images, PDFs, invoices, CVs, and text are processed locally in your browser without hidden server uploads.',
  },
  {
    icon: Zap,
    title: 'Instant & Account-Free',
    text: 'No sign-ups, no paywalls, no watermarks. Open any utility and export your finished file in seconds.',
  },
  {
    icon: CheckCircle2,
    title: 'Built for Real Everyday Work',
    text: 'From CNIC passport sheets and business invoices to Pakistan salary tax, Zakat, and Urdu voice narration.',
  },
  {
    icon: Smartphone,
    title: 'Fast on Mobile & Desktop',
    text: 'Responsive workspaces with high-contrast Obsidian Dark and crisp Light modes tailored for every screen.',
  },
];

export function HomePage() {
  const [group, setGroup] = useState<ShowcaseGroup>('all');
  const popular = getPopularTools().slice(0, 8);
  const totalTools = getPrimaryUniqueTools().length;
  const filteredShowcase = group === 'all' ? POWERHOUSE_TOOLS : POWERHOUSE_TOOLS.filter((t) => t.group === group);

  useEffect(() => {
    applySeo({
      title: 'SmartTools PK – Free Everyday Pro Tools & Online Utilities',
      description:
        'Create invoices, CVs, passport photo sheets, transparent signatures, calculate salary tax & Zakat, convert images & PDFs, and use 10,000+ word Urdu/English TTS free.',
      canonicalPath: '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'SmartTools PK',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        description:
          'Free, privacy-first online tools for invoices, CVs, passport photos, signatures, tax, Zakat, images, PDFs, code, SEO, audio, and files.',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    });
  }, []);

  return (
    <div>
      {/* Hero with Studio Glass Visual */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-[#222B38]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_25%_0%,rgba(16,185,129,0.16),transparent_65%),radial-gradient(ellipse_55%_45%_at_85%_20%,rgba(245,158,11,0.11),transparent_65%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_20%_0%,rgba(16,185,129,0.22),transparent_65%),radial-gradient(ellipse_55%_45%_at_85%_20%,rgba(245,158,11,0.14),transparent_65%)]"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-[1.12fr_0.88fr] items-stretch">
            <div className="flex flex-col justify-center">
              <p className="text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400 mb-4 tabular-nums">
                {totalTools}+ free tools · Zero sign-up · Runs directly in your browser
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.06] text-balance">
                Smart Tools Built for{' '}
                <span className="bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 bg-clip-text text-transparent">
                  Real Everyday Work
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                Generate business invoices, ATS-ready CVs, 300-DPI passport photo sheets, transparent
                signatures, Pakistan tax &amp; Zakat estimates, and 10,000+ word Urdu/English audio —
                all free in one sleek studio.
              </p>

              <div className="mt-8 max-w-xl">
                <ToolSearchBar size="lg" placeholder="Search — Invoice, CV, Passport Photo, Zakat, Background..." />
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/tools/invoice-generator"
                  className="btn-3d-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white whitespace-nowrap"
                >
                  Open Invoice Maker <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/all-tools"
                  className="btn-3d-secondary inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2A3544] bg-white dark:bg-[#141B24] px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
                >
                  Explore All {totalTools} Tools
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">Quick launch:</span>
                <Link to="/tools/resume-builder" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">CV Builder</Link>
                <Link to="/tools/passport-photo-maker" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Passport Photo</Link>
                <Link to="/tools/signature-maker" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Signature PNG</Link>
                <Link to="/tools/whatsapp-link-generator" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">WhatsApp QR</Link>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-[#222B38] bg-[#090C10] min-h-[260px] lg:min-h-[420px] shadow-2xl shadow-emerald-950/20">
              <img
                src="/src/assets/images/smarttools_hero_studio_1798623665161.jpg"
                alt="SmartTools PK precision studio abstract glass artwork"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#090C10]/85 via-[#090C10]/20 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <div className="grid grid-cols-3 gap-4 border-t border-white/15 pt-4 text-white">
                  <div>
                    <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-emerald-400">{totalTools}+</div>
                    <div className="text-[11px] sm:text-xs text-slate-300 mt-0.5">Live utilities</div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-amber-400">12</div>
                    <div className="text-[11px] sm:text-xs text-slate-300 mt-0.5">Categories</div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-white">100%</div>
                    <div className="text-[11px] sm:text-xs text-slate-300 mt-0.5">Free &amp; local</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Everyday Powerhouse Tools */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5">
              Most Useful Everyday Studio
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Powerhouse Tools You&apos;ll Actually Use
            </h2>
          </div>

          <div className="inline-flex flex-wrap items-center gap-2 self-start md:self-auto">
            {([
              { id: 'all', label: 'All Featured' },
              { id: 'docs', label: 'Docs & Jobs' },
              { id: 'money', label: 'Tax & Money' },
              { id: 'media', label: 'Media & Voice' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroup(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  group === tab.id
                    ? 'btn-3d-primary text-white'
                    : 'btn-3d-secondary border border-slate-200 dark:border-[#242F3D] bg-white dark:bg-[#141B24] text-slate-700 dark:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-3">
          {filteredShowcase.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.slug}
                to={`/tools/${item.slug}`}
                className="tile-3d group flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-[#242F3D] bg-gradient-to-b from-white to-slate-50 dark:from-[#161D27] dark:to-[#10151C] p-4 sm:p-5 hover:border-emerald-500/80"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3.5">
                    <span className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-[0_3px_0_rgba(15,23,42,0.08)] dark:shadow-[0_3px_0_rgba(0,0,0,0.65)]">
                      <Icon className={`w-5 h-5 ${item.accent}`} aria-hidden="true" />
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 hidden sm:block text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
                <div className="mt-3 sm:mt-4 pt-2.5 border-t border-slate-100 dark:border-[#1E2733] text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                  {item.meta}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Browse by Category */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Browse by Category
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Complete collections for media, documents, code, finance, SEO, and everyday tasks.
            </p>
          </div>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
          {CATEGORIES.map((cat) => {
            const count = getToolsByCategory(cat.slug).length;
            return (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                className="tile-3d group flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-[#242F3D] bg-gradient-to-b from-white to-slate-50 dark:from-[#161D27] dark:to-[#10151C] p-4 hover:border-emerald-500/80"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-[0_2px_0_rgba(15,23,42,0.08)] dark:shadow-[0_2px_0_rgba(0,0,0,0.65)]">
                      <CategoryIcon name={cat.iconName} className={`w-4 h-4 ${cat.accent}`} />
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {count}
                    </span>
                  </div>
                  <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors leading-snug">
                    {cat.shortName}
                  </h3>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Popular Classic Utilities */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              More Popular Tools
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Frequently used converters, PDF helpers, and image editors.
            </p>
          </div>
          <Link
            to="/all-tools"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            All {totalTools} tools <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {popular.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24">
        <div className="rounded-2xl border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] p-7 sm:p-10">
          <div className="max-w-xl mb-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Why People Bookmark SmartTools PK
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Practical utilities designed with speed, honest privacy, and zero distracting clutter.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_ITEMS.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <Icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-3" aria-hidden="true" />
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">{title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Quick answers on privacy, limits, and how SmartTools PK works.
          </p>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-[#222B38] border-y border-slate-200 dark:border-[#222B38]">
          {HOMEPAGE_FAQS.map((faq) => (
            <details key={faq.question} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                <span>{faq.question}</span>
                <span className="text-emerald-500 transition-transform group-open:rotate-45 text-xl leading-none">+</span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
