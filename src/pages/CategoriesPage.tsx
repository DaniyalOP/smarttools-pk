import { ArrowRight } from 'lucide-react';
import { type CSSProperties, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { CATEGORIES } from '../data/categories';
import { getToolsByCategory } from '../data/tools';
import { getCategoryVisual } from '../utils/categoryTheme';
import { applySeo } from '../utils/seo';

export function CategoriesPage() {
  useEffect(() => {
    applySeo({
      title: 'Tool Categories – 12 Utility Suites | SmartTools PK',
      description: 'Browse all 12 tool categories on SmartTools PK: Image, PDF, Text, Developer, Calculator, Unit, Color, Generator, SEO, Audio, Video, and File tools.',
      canonicalPath: '/categories',
    });
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <header className="mb-10 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Tool Categories
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Choose a category below to explore dedicated browser-based utilities for your workflow.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {CATEGORIES.map((cat) => {
          const tools = getToolsByCategory(cat.slug);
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
              <div>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <span
                    className={`icon-cube-3d inline-flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl text-white shrink-0 ${visual.iconBoxBg}`}
                    style={{ boxShadow: visual.iconShadow }}
                  >
                    <CategoryIcon name={cat.iconName} className="w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow-sm" />
                  </span>
                  <div className="text-right leading-none">
                    <div className={`count-3d text-3xl sm:text-4xl tabular-nums ${visual.countColor}`}>
                      {tools.length}
                    </div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-white/70">
                      Tools
                    </div>
                  </div>
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {cat.name}
                </h2>
                <p className="mt-1.5 hidden sm:block text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 leading-relaxed line-clamp-2">
                  {cat.description}
                </p>
              </div>
              <div className={`mt-4 inline-flex items-center gap-1.5 text-xs font-bold ${visual.countColor}`}>
                Open <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
