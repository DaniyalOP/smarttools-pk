import { ArrowUpRight, Play } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { usePlatform } from '../../context/PlatformContext';
import { getCategoryBySlug } from '../../data/categories';
import type { ToolDefinition } from '../../types/tool';
import { getCategoryVisual } from '../../utils/categoryTheme';
import { CategoryIcon } from './CategoryIcon';

export function ToolCard({ tool, showCategory = true }: { tool: ToolDefinition; showCategory?: boolean }) {
  const { getToolConfig } = usePlatform();
  const category = getCategoryBySlug(tool.category);
  const visual = getCategoryVisual(tool.category);
  const targetSlug = tool.canonicalSlug || tool.slug;
  const hasVideo = Boolean(getToolConfig(targetSlug)?.tutorialVideoUrl);

  const neonStyle = {
    '--tile-bottom': visual.neonBottom,
    '--tile-glow': visual.neonGlow,
  } as CSSProperties;

  return (
    <Link
      to={`/tools/${targetSlug}`}
      style={neonStyle}
      className={`tile-3d group flex h-full flex-col justify-between rounded-2xl border ${visual.cardBorder} ${visual.cardBg} p-3.5 sm:p-4`}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3.5">
          {category && (
            <span
              className={`icon-cube-3d inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-xl text-white shrink-0 ${visual.iconBoxBg}`}
              style={{ boxShadow: visual.iconShadow }}
            >
              <CategoryIcon name={category.iconName} className="w-5 h-5 sm:w-6 sm:h-6 text-white drop-shadow-sm" />
            </span>
          )}
          <ArrowUpRight
            className="w-4 h-4 text-slate-500 dark:text-white/60 group-hover:text-slate-900 dark:group-hover:text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0"
            aria-hidden="true"
          />
        </div>
        <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
          {tool.name}
        </h3>
        <p className="mt-1 hidden sm:block text-xs leading-relaxed text-slate-600 dark:text-slate-300/85 line-clamp-2">
          {tool.shortDescription}
        </p>
      </div>

      {(showCategory || tool.status !== 'live' || hasVideo) && (
        <div className="mt-3 flex items-center justify-between gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300/80">
          <div className="flex items-center gap-1.5 truncate">
            {showCategory && category && <span className="truncate">{category.shortName}</span>}
            {showCategory && category && tool.status !== 'live' && <span aria-hidden="true">·</span>}
            {tool.status === 'coming-soon' && (
              <span className="text-amber-600 dark:text-amber-300 font-bold">Soon</span>
            )}
            {tool.status === 'limited' && (
              <span className="text-emerald-600 dark:text-emerald-300 font-bold">Local</span>
            )}
          </div>
          {hasVideo && (
            <span
              title="Includes tutorial video"
              className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-300 font-bold shrink-0"
            >
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
              Video
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
