import { ArrowLeft, ChevronRight, Home, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getCategoryBySlug } from '../../data/categories';
import { getToolsByCategory } from '../../data/tools';
import type { ToolDefinition } from '../../types/tool';
import { StatusBanner } from './StatusBanner';
import { ToolCard } from './ToolCard';
import { ToolTutorialSection } from './ToolTutorialSection';

export function ToolPageShell({ tool, children }: { tool: ToolDefinition; children: ReactNode }) {
  const category = getCategoryBySlug(tool.category);
  const related = category
    ? getToolsByCategory(category.slug)
        .filter((t) => t.slug !== tool.slug && !t.canonicalSlug)
        .slice(0, 4)
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-6">
        <Link to="/" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <Link to="/all-tools" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
          All Tools
        </Link>
        {category && (
          <>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            <Link
              to={`/category/${category.slug}`}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              {category.name}
            </Link>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-slate-900 dark:text-slate-100 font-medium">{tool.name}</span>
      </nav>

      {/* Header */}
      <header className="mb-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>{category?.name}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            Local browser processing
          </span>
          {tool.status === 'coming-soon' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-600 dark:text-amber-400 font-medium">Coming Soon</span>
            </>
          )}
          {tool.status === 'limited' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">Browser Format Limits</span>
            </>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
          {tool.name}
        </h1>
        <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          {tool.shortDescription}
        </p>
      </header>

      {tool.limitationNote && (
        <div className="mb-6">
          <StatusBanner variant={tool.status === 'coming-soon' ? 'warning' : 'info'} title={tool.status === 'coming-soon' ? 'Requirements & Status' : 'Processing Note'}>
            {tool.limitationNote}
          </StatusBanner>
        </div>
      )}

      {/* Tutorial Video / Quick Guide */}
      <ToolTutorialSection tool={tool} />

      {/* Workspace */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 sm:p-7">
        {children}
      </section>

      {/* Prominent 3D Back to Home Action */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-gradient-to-b from-amber-400 to-orange-500 px-7 py-3.5 text-sm sm:text-base font-extrabold text-slate-950 shadow-[0_6px_0_#b45309,0_0_26px_rgba(245,158,11,0.42)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-1 active:shadow-[0_1px_0_#b45309]"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.6]" aria-hidden="true" />
          <Home className="w-5 h-5 stroke-[2.4]" aria-hidden="true" />
          Back to Home
        </Link>
        <Link
          to="/all-tools"
          className="btn-3d-primary inline-flex items-center gap-2 rounded-2xl border border-emerald-300/70 px-6 py-3.5 text-sm sm:text-base font-extrabold text-white"
        >
          Browse All Tools
        </Link>
      </div>

      {/* About & FAQs */}
      <section className="mt-12 grid gap-10 lg:grid-cols-5 border-t border-slate-200 dark:border-[#1B263B] pt-10">
        <div className="lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">
            About {tool.name}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {tool.description}
          </p>
        </div>
        <div className="lg:col-span-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-[#1B263B] border-y border-slate-200 dark:border-[#1B263B]">
            {tool.faqs.map((faq) => (
              <details key={faq.question} className="group py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <span>{faq.question}</span>
                  <span className="text-slate-400 transition-transform group-open:rotate-45 text-lg leading-none">+</span>
                </summary>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Related Tools */}
      {related.length > 0 && (
        <section className="mt-12">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              More in {category?.name}
            </h2>
            {category && (
              <Link
                to={`/category/${category.slug}`}
                className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                View all
              </Link>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((t) => (
              <ToolCard key={t.slug} tool={t} showCategory={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
