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
  Scissors,
  Share2,
  Smartphone,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react';
import { type CSSProperties, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ToolCard } from '../components/ui/ToolCard';
import { ToolSearchBar } from '../components/ui/ToolSearchBar';
import heroMachineryImg from '../assets/images/smarttools_machinery_hero_1798644164385.jpg';
import { CATEGORIES } from '../data/categories';
import { HOMEPAGE_FAQS } from '../data/faqs';
import {
  getPopularTools,
  getPrimaryUniqueTools,
  getToolsByCategory,
} from '../data/tools';
import { usePlatform } from '../context/PlatformContext';
import { getCategoryVisual } from '../utils/categoryTheme';
import { applySeo } from '../utils/seo';

type ShowcaseGroup = 'all' | 'docs' | 'money' | 'media';

const POWERHOUSE_TOOLS = [
  {
    slug: 'image-background-remover',
    group: 'media' as const,
    icon: Scissors,
    boxBg: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600',
    boxShadow: '0 4px 0 #0f766e, 0 8px 16px -4px rgba(16,185,129,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-emerald-50/90 to-white dark:from-[#0d2a26] dark:to-[#091c1a]',
    cardBorder: 'border-emerald-400/75 dark:border-emerald-400/60',
    neonBottom: '#059669',
    neonGlow: 'rgba(16, 185, 129, 0.42)',
    title: 'Background Remover',
    desc: 'Remove full image backgrounds automatically in one tap or erase & restore manually with a live brush.',
    meta: 'Creator · Auto & Brush',
  },
  {
    slug: 'image-object-remover',
    group: 'media' as const,
    icon: Wand2,
    boxBg: 'bg-gradient-to-br from-rose-400 via-pink-500 to-fuchsia-600',
    boxShadow: '0 4px 0 #be123c, 0 8px 16px -4px rgba(244,63,94,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-rose-50/90 to-white dark:from-[#2d1020] dark:to-[#1d0b16]',
    cardBorder: 'border-rose-400/75 dark:border-rose-400/60',
    neonBottom: '#e11d48',
    neonGlow: 'rgba(244, 63, 94, 0.42)',
    title: 'Object Remover',
    desc: 'Erase unwanted text, handles, marks, or objects with Smart Patch blending, brush size & Undo.',
    meta: 'Creator · Smart Patch',
  },
  {
    slug: 'urdu-text-to-speech',
    group: 'media' as const,
    icon: Volume2,
    boxBg: 'bg-gradient-to-br from-fuchsia-400 via-purple-500 to-indigo-600',
    boxShadow: '0 4px 0 #7e22ce, 0 8px 16px -4px rgba(168,85,247,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-fuchsia-50/90 to-white dark:from-[#261133] dark:to-[#1a0b24]',
    cardBorder: 'border-fuchsia-400/75 dark:border-fuchsia-400/60',
    neonBottom: '#9333ea',
    neonGlow: 'rgba(217, 70, 239, 0.42)',
    title: 'Text to Speech (Urdu / AI)',
    desc: 'Convert Urdu & English scripts into natural studio voice audio and download WAV files instantly.',
    meta: 'Creator · AI Voice WAV',
  },
  {
    slug: 'social-media-resizer',
    group: 'media' as const,
    icon: Share2,
    boxBg: 'bg-gradient-to-br from-orange-400 via-orange-500 to-pink-600',
    boxShadow: '0 4px 0 #c2410c, 0 8px 16px -4px rgba(249,115,22,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-orange-50/90 to-white dark:from-[#2c170c] dark:to-[#1f1009]',
    cardBorder: 'border-orange-400/75 dark:border-orange-400/60',
    neonBottom: '#ea580c',
    neonGlow: 'rgba(249, 115, 22, 0.38)',
    title: 'Social Media Resizer',
    desc: 'Resize 1 photo into YouTube, Instagram, Story/TikTok, Facebook, LinkedIn & X sizes in one ZIP.',
    meta: '6 Sizes · ZIP Pack',
  },
  {
    slug: 'passport-photo-maker',
    group: 'media' as const,
    icon: Camera,
    boxBg: 'bg-gradient-to-br from-sky-400 via-sky-500 to-blue-600',
    boxShadow: '0 4px 0 #0369a1, 0 8px 16px -4px rgba(14,165,233,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-sky-50/90 to-white dark:from-[#0d2236] dark:to-[#091826]',
    cardBorder: 'border-sky-400/75 dark:border-sky-400/60',
    neonBottom: '#0284c7',
    neonGlow: 'rgba(14, 165, 233, 0.38)',
    title: 'Passport Photo Maker',
    desc: 'Turn any selfie into CNIC / Passport / US Visa size and auto-tile 6–8 copies on a 4×6" print sheet.',
    meta: '300 DPI · Print Sheet',
  },
  {
    slug: 'whatsapp-link-generator',
    group: 'media' as const,
    icon: MessageCircle,
    boxBg: 'bg-gradient-to-br from-lime-400 via-emerald-500 to-green-600',
    boxShadow: '0 4px 0 #15803d, 0 8px 16px -4px rgba(34,197,94,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-lime-50/90 to-white dark:from-[#16290e] dark:to-[#0f1d0a]',
    cardBorder: 'border-lime-400/75 dark:border-lime-400/60',
    neonBottom: '#65a30d',
    neonGlow: 'rgba(132, 204, 22, 0.38)',
    title: 'WhatsApp Direct & QR',
    desc: 'Message numbers without saving contacts and download scan-to-chat QR codes for your shop.',
    meta: 'Business · QR Code',
  },
  {
    slug: 'invoice-generator',
    group: 'docs' as const,
    icon: FileSpreadsheet,
    boxBg: 'bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600',
    boxShadow: '0 4px 0 #047857, 0 8px 16px -4px rgba(16,185,129,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-emerald-50/90 to-white dark:from-[#0f2922] dark:to-[#0a1d19]',
    cardBorder: 'border-emerald-400/75 dark:border-emerald-400/60',
    neonBottom: '#059669',
    neonGlow: 'rgba(16, 185, 129, 0.38)',
    title: 'Invoice & Receipt Maker',
    desc: 'Create PKR / USD business invoices with logo, GST, JazzCash/IBAN notes, and instant PDF print.',
    meta: 'Business · Print PDF',
  },
  {
    slug: 'resume-builder',
    group: 'docs' as const,
    icon: FileCheck2,
    boxBg: 'bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600',
    boxShadow: '0 4px 0 #b45309, 0 8px 16px -4px rgba(245,158,11,0.65), inset 0 1px 0 rgba(255,255,255,0.5)',
    cardBg: 'bg-gradient-to-b from-amber-50/90 to-white dark:from-[#2b1f0b] dark:to-[#1d1508]',
    cardBorder: 'border-amber-400/75 dark:border-amber-400/60',
    neonBottom: '#d97706',
    neonGlow: 'rgba(245, 158, 11, 0.38)',
    title: 'CV / Resume Builder',
    desc: 'Build a modern, ATS-friendly CV with 3 clean themes, photo upload, live preview, and PDF export.',
    meta: 'Jobs · 3 Themes',
  },
  {
    slug: 'signature-maker',
    group: 'docs' as const,
    icon: PenTool,
    boxBg: 'bg-gradient-to-br from-rose-400 via-rose-500 to-red-600',
    boxShadow: '0 4px 0 #be123c, 0 8px 16px -4px rgba(244,63,94,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-rose-50/90 to-white dark:from-[#2b101b] dark:to-[#1d0b13]',
    cardBorder: 'border-rose-400/75 dark:border-rose-400/60',
    neonBottom: '#e11d48',
    neonGlow: 'rgba(244, 63, 94, 0.38)',
    title: 'Signature Maker (PNG)',
    desc: 'Draw smoothly or type in cursive script fonts and download a crisp transparent signature PNG.',
    meta: 'Transparent · Ready for PDF',
  },
  {
    slug: 'salary-zakat-calculator',
    group: 'money' as const,
    icon: Calculator,
    boxBg: 'bg-gradient-to-br from-teal-400 via-teal-500 to-cyan-600',
    boxShadow: '0 4px 0 #0f766e, 0 8px 16px -4px rgba(20,184,166,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-teal-50/90 to-white dark:from-[#0c2729] dark:to-[#081c1e]',
    cardBorder: 'border-teal-400/75 dark:border-teal-400/60',
    neonBottom: '#0d9488',
    neonGlow: 'rgba(20, 184, 166, 0.38)',
    title: 'Salary Tax & Zakat',
    desc: 'Estimate Pakistan salaried income tax & take-home pay, or calculate 2.5% Zakat with Gold/Silver Nisab.',
    meta: 'Finance · PKR',
  },
  {
    slug: 'loan-emi-calculator',
    group: 'money' as const,
    icon: Calculator,
    boxBg: 'bg-gradient-to-br from-indigo-400 via-indigo-500 to-violet-600',
    boxShadow: '0 4px 0 #4338ca, 0 8px 16px -4px rgba(99,102,241,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-indigo-50/90 to-white dark:from-[#181a38] dark:to-[#111227]',
    cardBorder: 'border-indigo-400/75 dark:border-indigo-400/60',
    neonBottom: '#4f46e5',
    neonGlow: 'rgba(99, 102, 241, 0.38)',
    title: 'Loan / EMI Calculator',
    desc: 'Calculate monthly installments, total markup, and download a full month-by-month CSV schedule.',
    meta: 'Finance · CSV Export',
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
  const { isToolVisible } = usePlatform();
  const [group, setGroup] = useState<ShowcaseGroup>('all');
  const popular = getPopularTools().filter((t) => isToolVisible(t.slug)).slice(0, 8);
  const totalTools = getPrimaryUniqueTools().length;
  const imageCategoryTools = getToolsByCategory('image-tools').filter(
    (t) => !t.canonicalSlug && isToolVisible(t.slug)
  );
  const visiblePowerhouse = POWERHOUSE_TOOLS.filter((t) => isToolVisible(t.slug));
  const filteredShowcase = group === 'all' ? visiblePowerhouse : visiblePowerhouse.filter((t) => t.group === group);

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
                <ToolSearchBar size="lg" placeholder="Search — BG Remover, Object Remover, TTS, CV, PDF..." />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/all-tools"
                  className="inline-flex items-center gap-2.5 rounded-2xl border border-cyan-200 bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 px-6 sm:px-7 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-[0_6px_0_#0369a1,0_0_28px_rgba(20,184,166,0.55),inset_0_1px_0_rgba(255,255,255,0.4)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-1 active:shadow-[0_1px_0_#0369a1] whitespace-nowrap"
                >
                  <Zap className="w-5 h-5 fill-amber-300 text-amber-200" aria-hidden="true" />
                  Explore All {totalTools} Tools
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-5 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Quick Launch
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { to: '/tools/image-background-remover', label: 'BG Remover', icon: Scissors, cls: 'btn-3d-primary border border-emerald-300 text-white' },
                    { to: '/tools/image-object-remover', label: 'Object Remover', icon: Wand2, cls: 'btn-3d-rose' },
                    { to: '/tools/urdu-text-to-speech', label: 'Text to Speech', icon: Volume2, cls: 'btn-3d-violet' },
                    { to: '/tools/resume-builder', label: 'CV Builder', icon: FileCheck2, cls: 'btn-3d-amber' },
                    { to: '/tools/passport-photo-maker', label: 'Passport Photo', icon: Camera, cls: 'btn-3d-sky' },
                    { to: '/tools/signature-maker', label: 'Signature PNG', icon: PenTool, cls: 'border border-pink-300 bg-gradient-to-b from-pink-400 to-rose-600 text-white shadow-[0_3.5px_0_#9f1239,0_6px_14px_-5px_rgba(236,72,153,0.5)] hover:brightness-105' },
                    { to: '/tools/whatsapp-link-generator', label: 'WhatsApp QR', icon: MessageCircle, cls: 'border border-lime-300 bg-gradient-to-b from-lime-400 to-green-600 text-slate-950 shadow-[0_3.5px_0_#15803d,0_6px_14px_-5px_rgba(132,204,22,0.5)] hover:brightness-105' },
                    { to: '/smart-data-cleaner', label: 'Data Cleaner', icon: FileSpreadsheet, cls: 'border border-cyan-300 bg-gradient-to-b from-cyan-400 to-teal-600 text-white shadow-[0_3.5px_0_#0e7490,0_6px_14px_-5px_rgba(6,182,212,0.5)] hover:brightness-105' },
                    { to: '/shadow-remover', label: 'Shadow Remover', icon: Wand2, cls: 'border border-fuchsia-300 bg-gradient-to-b from-violet-400 to-fuchsia-600 text-white shadow-[0_3.5px_0_#7e22ce,0_6px_14px_-5px_rgba(168,85,247,0.55)] hover:brightness-105' },
                  ].map(({ to, label, icon: ChipIcon, cls }) => (
                    <Link
                      key={to}
                      to={to}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 ${cls}`}
                    >
                      <ChipIcon className="w-3.5 h-3.5 stroke-[2.4]" aria-hidden="true" />
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-emerald-400/35 dark:border-emerald-400/30 bg-[#090C10] min-h-[260px] lg:min-h-[420px] shadow-[0_14px_40px_-10px_rgba(16,185,129,0.28)]">
              <img
                src={heroMachineryImg}
                alt="SmartTools PK digital toolbox with camera, microphone, gears, PDF documents, and calculator"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#090C10]/85 via-transparent to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <div className="grid grid-cols-3 gap-4 border-t border-white/15 pt-4 text-white">
                  <div>
                    <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-emerald-400">{totalTools}+</div>
                    <div className="text-[11px] sm:text-xs text-slate-300 mt-0.5">Live utilities</div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-amber-400">{CATEGORIES.length}</div>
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

          <div className="inline-flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            {([
              {
                id: 'all',
                label: 'All Featured',
                activeCls: 'border-emerald-300 bg-gradient-to-b from-emerald-400 to-emerald-600 text-white shadow-[0_5px_0_#047857,0_0_22px_rgba(16,185,129,0.55)]',
                idleCls: 'border-emerald-400/75 bg-emerald-500/15 dark:bg-[#0e2d24] text-emerald-700 dark:text-emerald-200 shadow-[0_4px_0_#047857,0_8px_16px_-6px_rgba(16,185,129,0.4)] hover:bg-emerald-500/25',
              },
              {
                id: 'docs',
                label: 'Docs & Jobs',
                activeCls: 'border-sky-300 bg-gradient-to-b from-sky-400 to-blue-600 text-white shadow-[0_5px_0_#0369a1,0_0_22px_rgba(14,165,233,0.55)]',
                idleCls: 'border-sky-400/75 bg-sky-500/15 dark:bg-[#0e253d] text-sky-700 dark:text-sky-200 shadow-[0_4px_0_#0369a1,0_8px_16px_-6px_rgba(14,165,233,0.4)] hover:bg-sky-500/25',
              },
              {
                id: 'money',
                label: 'Tax & Money',
                activeCls: 'border-amber-300 bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 shadow-[0_5px_0_#b45309,0_0_22px_rgba(245,158,11,0.55)]',
                idleCls: 'border-amber-400/75 bg-amber-500/15 dark:bg-[#2d200a] text-amber-800 dark:text-amber-200 shadow-[0_4px_0_#b45309,0_8px_16px_-6px_rgba(245,158,11,0.4)] hover:bg-amber-500/25',
              },
              {
                id: 'media',
                label: 'Media & Voice',
                activeCls: 'border-fuchsia-300 bg-gradient-to-b from-fuchsia-400 to-purple-600 text-white shadow-[0_5px_0_#7e22ce,0_0_22px_rgba(217,70,239,0.55)]',
                idleCls: 'border-fuchsia-400/75 bg-fuchsia-500/15 dark:bg-[#281236] text-fuchsia-700 dark:text-fuchsia-200 shadow-[0_4px_0_#7e22ce,0_8px_16px_-6px_rgba(217,70,239,0.4)] hover:bg-fuchsia-500/25',
              },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroup(tab.id)}
                className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-extrabold tracking-tight cursor-pointer whitespace-nowrap transition-all duration-150 hover:-translate-y-0.5 active:translate-y-1 ${
                  group === tab.id ? tab.activeCls : tab.idleCls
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
            const neonStyle = {
              '--tile-bottom': item.neonBottom,
              '--tile-glow': item.neonGlow,
            } as CSSProperties;
            return (
              <Link
                key={item.slug}
                to={`/tools/${item.slug}`}
                style={neonStyle}
                className={`tile-3d group flex flex-col justify-between rounded-2xl border ${item.cardBorder} ${item.cardBg} p-4 sm:p-5`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3.5">
                    <span
                      className={`icon-cube-3d inline-flex h-12 w-12 sm:h-13 sm:w-13 items-center justify-center rounded-2xl text-white shrink-0 ${item.boxBg}`}
                      style={{ boxShadow: item.boxShadow }}
                    >
                      <Icon className="w-6 h-6 text-white drop-shadow-sm" aria-hidden="true" />
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 text-slate-500 dark:text-white/60 group-hover:text-slate-900 dark:group-hover:text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 hidden sm:block text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300/85">
                    {item.desc}
                  </p>
                </div>
                <div className="mt-3 sm:mt-4 pt-2.5 border-t border-slate-200/70 dark:border-white/10 text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300/80 truncate">
                  {item.meta}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Complete Image Tools Category directly below All Featured */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 sm:pt-18">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="heading-category text-3xl sm:text-4xl lg:text-[2.5rem] leading-tight">
              Image Tools
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              All {imageCategoryTools.length} image editors, removers, converters, and resizers in one place.
            </p>
          </div>
          <Link
            to="/category/image-tools"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {imageCategoryTools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} showCategory={false} />
          ))}
        </div>
      </section>

      {/* Browse by Category */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="heading-category text-3xl sm:text-4xl lg:text-[2.6rem] leading-tight">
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

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {CATEGORIES.map((cat) => {
            const count = getToolsByCategory(cat.slug).length;
            const visual = getCategoryVisual(cat.slug);
            const neonStyle = {
              '--tile-bottom': visual.neonBottom,
              '--tile-glow': visual.neonGlow,
            } as CSSProperties;
            return (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                style={neonStyle}
                className={`tile-3d group flex flex-col justify-between rounded-2xl border ${visual.cardBorder} ${visual.cardBg} p-4 sm:p-5`}
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <span
                    className={`icon-cube-3d inline-flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl text-white shrink-0 ${visual.iconBoxBg}`}
                    style={{ boxShadow: visual.iconShadow }}
                  >
                    <CategoryIcon name={cat.iconName} className="w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow-sm" />
                  </span>
                  <div className="text-right leading-none">
                    <div className={`count-3d text-3xl sm:text-4xl tabular-nums ${visual.countColor}`}>
                      {count}
                    </div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-white/75">
                      Tools
                    </div>
                  </div>
                </div>
                <h3 className="category-title-font text-[15px] sm:text-[17px] text-slate-900 dark:text-white leading-snug">
                  {cat.name}
                </h3>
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
