import { ArrowRight } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { CATEGORIES } from '../data/categories';
import { getToolsByCategory } from '../data/tools';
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
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          Tool Categories
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Choose a category below to explore dedicated browser-based utilities for your workflow.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {CATEGORIES.map((cat) => {
          const tools = getToolsByCategory(cat.slug);
          return (
            <Link
              key={cat.slug}
              to={`/category/${cat.slug}`}
              className="tile-3d group flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-[#242F3D] bg-gradient-to-b from-white to-slate-50 dark:from-[#161D27] dark:to-[#10151C] p-4 sm:p-5 hover:border-emerald-500/80"
            >
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-[0_3px_0_rgba(15,23,42,0.08)] dark:shadow-[0_3px_0_rgba(0,0,0,0.65)]">
                    <CategoryIcon name={cat.iconName} className={`w-5 h-5 ${cat.accent}`} />
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {tools.length} tools
                  </span>
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors">
                  {cat.name}
                </h2>
                <p className="mt-1.5 hidden sm:block text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {cat.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Open <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
