import { ArrowLeft, ChevronRight, Home, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getCategoryBySlug } from '../../data/categories';
import type { ToolDefinition } from '../../types/tool';
import { buildToolSeoContent, getRelatedToolsForTool } from '../../utils/toolContent';
import { getToolUrduContent } from '../../utils/toolUrduContent';
import { StatusBanner } from './StatusBanner';
import { ToolCard } from './ToolCard';
import { ToolTutorialSection } from './ToolTutorialSection';

export function ToolPageShell({ tool, children }: { tool: ToolDefinition; children: ReactNode }) {
  const category = getCategoryBySlug(tool.category);
  const seoContent = buildToolSeoContent(tool);
  const urduContent = getToolUrduContent(tool.canonicalSlug || tool.slug);
  const related = getRelatedToolsForTool(tool, 4);

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-6 lg:px-8 py-4 sm:py-7">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mb-2.5">
        <Link to="/" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3 h-3" aria-hidden="true" />
        <Link to="/all-tools" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
          All Tools
        </Link>
        {category && (
          <>
            <ChevronRight className="w-3 h-3" aria-hidden="true" />
            <Link
              to={`/category/${category.slug}`}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              {category.name}
            </Link>
          </>
        )}
        <ChevronRight className="w-3 h-3" aria-hidden="true" />
        <span className="text-slate-900 dark:text-slate-100 font-medium">{tool.name}</span>
      </nav>

      {/* Compact Header */}
      <header className="mb-3.5 sm:mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white text-balance">
            {tool.name}
          </h1>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            {tool.suite === 'ai' ? 'AI · Deleted in 60s' : 'Private · In-Browser'}
          </span>
        </div>
        <p className="mt-1 max-w-2xl text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-snug line-clamp-2 sm:line-clamp-none">
          {tool.shortDescription}
        </p>
        {(tool.status === 'coming-soon' || tool.status === 'limited') && (
          <div className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold">
            {tool.status === 'coming-soon' && (
              <span className="text-amber-600 dark:text-amber-400">Coming Soon</span>
            )}
            {tool.status === 'limited' && (
              <span className="text-blue-600 dark:text-blue-400">Browser Format Limits</span>
            )}
          </div>
        )}
      </header>

      {tool.status === 'coming-soon' && tool.limitationNote && (
        <div className="mb-4">
          <StatusBanner variant="warning" title="Requirements & Status">
            {tool.limitationNote}
          </StatusBanner>
        </div>
      )}

      {/* Workspace — immediately visible on first mobile screen */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-3 sm:p-5">
        {children}
      </section>

      {/* Prominent 3D Back to Home Action */}
      <div className="mt-5 sm:mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-2xl border border-amber-300 bg-gradient-to-b from-amber-400 to-orange-500 px-5 sm:px-7 py-2.5 sm:py-3 text-sm sm:text-base font-extrabold text-slate-950 shadow-[0_5px_0_#b45309,0_0_22px_rgba(245,158,11,0.38)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-1 active:shadow-[0_1px_0_#b45309]"
        >
          <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.6]" aria-hidden="true" />
          <Home className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.4]" aria-hidden="true" />
          Back to Home
        </Link>
        <Link
          to="/all-tools"
          className="btn-3d-primary inline-flex items-center gap-2 rounded-2xl border border-emerald-300/70 px-5 sm:px-6 py-2.5 sm:py-3 text-sm sm:text-base font-extrabold text-white"
        >
          Browse All Tools
        </Link>
      </div>

      {/* Quick Guide moved below workspace so tools stay on the first screen */}
      <div className="mt-8">
        <ToolTutorialSection tool={tool} />
      </div>

      {/* SEO Content Section (~200 words: What is, 3 Steps, 3 FAQs) */}
      <article className="mt-12 grid gap-10 lg:grid-cols-5 border-t border-slate-200 dark:border-[#1B263B] pt-10">
        <div className="lg:col-span-2 space-y-6">
          <section>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2.5">
              {seoContent.whatIsHeading}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {seoContent.whatIsParagraph}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-3">
              {seoContent.howToHeading}
            </h2>
            <ol className="space-y-2.5">
              {seoContent.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="lg:col-span-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-[#1B263B] border-y border-slate-200 dark:border-[#1B263B]">
            {seoContent.faqs.map((faq) => (
              <details key={faq.question} className="group py-3.5" open>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <span>{faq.question}</span>
                  <span className="text-slate-400 transition-transform group-open:rotate-45 text-lg leading-none">+</span>
                </summary>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </article>

      {/* Scoped Urdu Guidance Section (system fonts only, zero extra downloads) */}
      {urduContent && (
        <article
          lang="ur"
          dir="rtl"
          className="mt-10 rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0D1424]/80 p-5 sm:p-7 text-right font-['Noto_Naskh_Arabic','Urdu_Typesetting','Segoe_UI',Tahoma,Arial,sans-serif]"
        >
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-6 leading-relaxed">
            {urduContent.heading}
          </h2>

          <div className="grid gap-8 lg:grid-cols-5">
            <div className="lg:col-span-2 space-y-6">
              <section>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2.5 leading-relaxed">
                  {urduContent.whatIsHeading}
                </h3>
                <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-loose">
                  {urduContent.whatIsParagraph}
                </p>
              </section>

              <section>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-3 leading-relaxed">
                  {urduContent.howToHeading}
                </h3>
                <ol className="space-y-3">
                  {urduContent.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-loose"
                    >
                      <span className="mt-1.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            <section className="lg:col-span-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 leading-relaxed">
                {urduContent.faqsHeading}
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-[#1B263B] border-y border-slate-200 dark:border-[#1B263B]">
                {urduContent.faqs.map((faq) => (
                  <details key={faq.question} className="group py-3.5" open>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                      <span>{faq.question}</span>
                      <span className="text-slate-400 transition-transform group-open:rotate-45 text-lg leading-none">+</span>
                    </summary>
                    <p className="mt-2 text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-loose">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </article>
      )}

      {/* Related Tools */}
      {related.length > 0 && (
        <section aria-labelledby="related-tools-heading" className="mt-12">
          <div className="flex items-center justify-between mb-5">
            <h2 id="related-tools-heading" className="text-lg font-bold text-slate-900 dark:text-white">
              Related Tools
            </h2>
            {category && (
              <Link
                to={`/category/${category.slug}`}
                className="text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                More in {category.name}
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
