import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ToolCard } from '../components/ui/ToolCard';
import { usePlatform } from '../context/PlatformContext';
import { CATEGORIES } from '../data/categories';
import { getPrimaryUniqueTools, searchTools } from '../data/tools';
import type { CategorySlug } from '../types/tool';
import { applySeo } from '../utils/seo';

export function AllToolsPage() {
  const { isToolVisible } = usePlatform();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategorySlug | 'all'>('all');

  useEffect(() => {
    applySeo({
      title: 'All Online Tools – Complete Directory | SmartTools PK',
      description: 'Browse and filter every free browser-based utility on SmartTools PK across 12 categories.',
      canonicalPath: '/all-tools',
    });
  }, []);

  const allCount = useMemo(
    () => getPrimaryUniqueTools().filter((t) => isToolVisible(t.canonicalSlug || t.slug)).length,
    [isToolVisible],
  );

  const filtered = useMemo(() => {
    const base = searchTools(query).filter((t) => isToolVisible(t.canonicalSlug || t.slug));
    if (selectedCategory === 'all') return base;
    return base.filter(
      (t) => t.category === selectedCategory || t.secondaryCategories?.includes(selectedCategory)
    );
  }, [query, selectedCategory, isToolVisible]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          All Tools
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 tabular-nums">
          Explore all {allCount} utilities organized across 12 categories in one quick-launch grid.
        </p>
      </header>

      <div className="space-y-5 mb-8">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tools by name, keyword, or category..."
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#242F3D] bg-white dark:bg-[#11161D] pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'btn-3d-primary text-white'
                : 'btn-3d-secondary border border-slate-200 dark:border-[#242F3D] bg-white dark:bg-[#141B24] text-slate-700 dark:text-slate-200 hover:border-emerald-500/60'
            }`}
          >
            All ({allCount})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.slug
                  ? 'btn-3d-primary text-white'
                  : 'btn-3d-secondary border border-slate-200 dark:border-[#242F3D] bg-white dark:bg-[#141B24] text-slate-700 dark:text-slate-200 hover:border-emerald-500/60'
              }`}
            >
              {cat.shortName}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 tabular-nums">
        Showing {filtered.length} {filtered.length === 1 ? 'tool' : 'tools'}
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#242F3D] bg-white dark:bg-[#11161D] p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No tools matched your search. Clear your filters to view all utilities.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('all');
            }}
            className="btn-3d-primary mt-5 rounded-xl px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
}
