import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCategoryBySlug } from '../../data/categories';
import type { ToolDefinition } from '../../types/tool';
import { CategoryIcon } from './CategoryIcon';

export function ToolCard({ tool, showCategory = true }: { tool: ToolDefinition; showCategory?: boolean }) {
  const category = getCategoryBySlug(tool.category);
  const targetSlug = tool.canonicalSlug || tool.slug;

  return (
    <Link
      to={`/tools/${targetSlug}`}
      className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5 transition-colors hover:border-blue-500/50 dark:hover:border-blue-500/50 hover:bg-slate-50 dark:hover:bg-[#111A2E]"
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          {category && (
            <CategoryIcon name={category.iconName} className={`w-5 h-5 shrink-0 ${category.accent}`} />
          )}
          <ArrowUpRight
            className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0"
            aria-hidden="true"
          />
        </div>
        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
          {tool.name}
        </h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
          {tool.shortDescription}
        </p>
      </div>

      {(showCategory || tool.status !== 'live') && (
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {showCategory && category && <span>{category.shortName}</span>}
          {showCategory && category && tool.status !== 'live' && <span aria-hidden="true">·</span>}
          {tool.status === 'coming-soon' && (
            <span className="text-amber-600 dark:text-amber-400 font-medium">Coming Soon</span>
          )}
          {tool.status === 'limited' && (
            <span className="text-blue-600 dark:text-blue-400 font-medium">Browser Limits</span>
          )}
        </div>
      )}
    </Link>
  );
}
