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
      className="tile-3d group flex h-full flex-col justify-between rounded-2xl border border-slate-200 dark:border-[#242F3D] bg-gradient-to-b from-white to-slate-50 dark:from-[#161D27] dark:to-[#10151C] p-3.5 sm:p-4 hover:border-emerald-500/80 dark:hover:border-emerald-500/70"
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          {category && (
            <span className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-[0_2px_0_rgba(15,23,42,0.08)] dark:shadow-[0_2px_0_rgba(0,0,0,0.65)] shrink-0">
              <CategoryIcon name={category.iconName} className={`w-4 h-4 sm:w-5 sm:h-5 ${category.accent}`} />
            </span>
          )}
          <ArrowUpRight
            className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0"
            aria-hidden="true"
          />
        </div>
        <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors leading-snug line-clamp-2">
          {tool.name}
        </h3>
        <p className="mt-1 hidden sm:block text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
          {tool.shortDescription}
        </p>
      </div>

      {(showCategory || tool.status !== 'live') && (
        <div className="mt-2.5 sm:mt-3 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {showCategory && category && <span className="truncate">{category.shortName}</span>}
          {showCategory && category && tool.status !== 'live' && <span aria-hidden="true">·</span>}
          {tool.status === 'coming-soon' && (
            <span className="text-amber-600 dark:text-amber-400 font-semibold">Soon</span>
          )}
          {tool.status === 'limited' && (
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Local</span>
          )}
        </div>
      )}
    </Link>
  );
}
