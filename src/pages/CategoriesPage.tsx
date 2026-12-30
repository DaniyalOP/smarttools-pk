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

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((cat) => {
          const tools = getToolsByCategory(cat.slug);
          return (
            <Link
              key={cat.slug}
              to={`/category/${cat.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-6 transition-colors hover:border-blue-500/50 hover:bg-slate-50 dark:hover:bg-[#111A2E]"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <CategoryIcon name={cat.iconName} className={`w-6 h-6 ${cat.accent}`} />
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {tools.length} tools
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {cat.name}
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {cat.description}
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
                Open category <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
