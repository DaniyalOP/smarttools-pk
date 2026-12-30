import { ArrowRight, CheckCircle2, Lock, Smartphone, Zap } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ToolCard } from '../components/ui/ToolCard';
import { ToolSearchBar } from '../components/ui/ToolSearchBar';
import { CATEGORIES } from '../data/categories';
import { HOMEPAGE_FAQS } from '../data/faqs';
import {
  getPopularTools,
  getPrimaryUniqueTools,
  getRecentlyAddedTools,
  getToolsByCategory,
} from '../data/tools';
import { applySeo } from '../utils/seo';

const WHY_ITEMS = [
  {
    icon: Lock,
    title: 'Private by Default',
    text: 'Images, PDFs, text, archives, and media are processed locally in your browser memory instead of uploading to third-party servers.',
  },
  {
    icon: Zap,
    title: 'Fast & Account-Free',
    text: 'Open any tool directly, drop your file or paste text, and download your result with zero sign-ups or paywalls.',
  },
  {
    icon: CheckCircle2,
    title: 'Real Functionality Only',
    text: 'Every active tool runs genuine processing logic. Features needing dedicated WASM or server engines are transparently marked Coming Soon.',
  },
  {
    icon: Smartphone,
    title: 'Ready on Every Screen',
    text: 'Clean responsive workspaces with light and dark modes designed for desktops, tablets, and smartphones.',
  },
];

export function HomePage() {
  const popular = getPopularTools().slice(0, 8);
  const recent = getRecentlyAddedTools().slice(0, 8);
  const totalTools = getPrimaryUniqueTools().length;

  useEffect(() => {
    applySeo({
      title: 'SmartTools PK – All Your Online Tools in One Place',
      description:
        'Free, fast, and privacy-first online tools for images, PDFs, text, developers, calculators, colors, SEO, audio, video, and files. Runs directly in your browser.',
      canonicalPath: '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'SmartTools PK',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        description:
          'Free, privacy-first online tools for images, PDFs, text, developers, calculators, colors, SEO, audio, video, and files.',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    });
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/80 dark:border-[#1B263B]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_-10%,rgba(59,130,246,0.18),transparent_70%),radial-gradient(ellipse_50%_40%_at_80%_10%,rgba(124,58,237,0.14),transparent_70%)] dark:bg-[radial-gradient(ellipse_70%_55%_at_50%_-10%,rgba(59,130,246,0.22),transparent_70%),radial-gradient(ellipse_50%_40%_at_80%_10%,rgba(124,58,237,0.2),transparent_70%)]"
        />
        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-20 sm:py-28 text-center">
          <p className="text-xs sm:text-sm font-medium text-blue-600 dark:text-blue-400 mb-4 tabular-nums">
            {totalTools}+ free utilities · 12 categories · Runs locally in your browser
          </p>
          <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1] text-balance">
            All Your Online Tools in One Place
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            Convert images, organize PDFs, format code, analyze SEO, calculate taxes, and inspect files
            with fast, free, privacy-first tools built for everyday work.
          </p>

          <div className="mx-auto mt-9 max-w-2xl">
            <ToolSearchBar size="lg" placeholder="Search tools — PDF Merge, JPG to PNG, JSON, GST, QR Code..." />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Popular:</span>
            <Link to="/tools/image-compressor" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Image Compressor
            </Link>
            <Link to="/tools/pdf-merge" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              PDF Merge
            </Link>
            <Link to="/tools/json-formatter" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              JSON Formatter
            </Link>
            <Link to="/tools/gst-calculator" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              GST Calculator
            </Link>
            <Link to="/tools/password-generator" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Password Generator
            </Link>
          </div>
        </div>
      </section>

      {/* Popular Tools */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Popular Tools
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Everyday utilities people open most often.
            </p>
          </div>
          <Link
            to="/all-tools"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            All tools <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {popular.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      {/* Browse by Category */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Browse by Category
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Organized collections covering media, documents, code, finance, SEO, and files.
            </p>
          </div>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {CATEGORIES.map((cat) => {
            const count = getToolsByCategory(cat.slug).length;
            return (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 transition-colors hover:border-violet-500/50 dark:hover:border-violet-500/50 hover:bg-slate-50 dark:hover:bg-[#111A2E]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <CategoryIcon name={cat.iconName} className={`w-5 h-5 ${cat.accent}`} />
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {count} tools
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                    {cat.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recently Added Tools */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="mb-7">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Recently Added Tools
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Fresh utilities added to the SmartTools PK directory.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {recent.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24">
        <div className="rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-7 sm:p-10">
          <div className="max-w-xl mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Why Choose SmartTools PK
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Built for speed, clarity, and honest local processing without clutter or hidden uploads.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_ITEMS.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-3" aria-hidden="true" />
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">{title}</h3>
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
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Quick answers on privacy, limits, and how SmartTools PK works.
          </p>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-[#1B263B] border-y border-slate-200 dark:border-[#1B263B]">
          {HOMEPAGE_FAQS.map((faq) => (
            <details key={faq.question} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                <span>{faq.question}</span>
                <span className="text-slate-400 transition-transform group-open:rotate-45 text-xl leading-none">+</span>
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
