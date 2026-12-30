import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ToolCard } from '../components/ui/ToolCard';
import { CATEGORIES } from '../data/categories';
import { getPrimaryUniqueTools, searchTools } from '../data/tools';
import type { CategorySlug } from '../types/tool';
import { applySeo } from '../utils/seo';

export function AllToolsPage() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategorySlug | 'all'>('all');

  useEffect(() => {
    applySeo({
      title: 'All Online Tools – Complete Directory | SmartTools PK',
      description: 'Browse and filter every free browser-based utility on SmartTools PK across 12 categories.',
      canonicalPath: '/all-tools',
    });
  }, []);

  const allCount = getPrimaryUniqueTools().length;

  const filtered = useMemo(() => {
    const base = searchTools(query);
    if (selectedCategory === 'all') return base;
    return base.filter(
      (t) => t.category === selectedCategory || t.secondaryCategories?.includes(selectedCategory)
    );
  }, [query, selectedCategory]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          All Tools
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 tabular-nums">
          Explore all {allCount} utilities organized across 12 categories. Filter by name or category below.
        </p>
      </header>

      <div className="space-y-4 mb-8">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tools by name, keyword, or category..."
            className="h-11 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-300 hover:border-blue-500/50'
            }`}
          >
            All ({allCount})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.slug
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-300 hover:border-blue-500/50'
              }`}
            >
              {cat.shortName}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 tabular-nums">
        Showing {filtered.length} {filtered.length === 1 ? 'tool' : 'tools'}
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No tools matched your search. Clear your filters to view all utilities.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('all');
            }}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
}
