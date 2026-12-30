import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCategoryBySlug } from '../../data/categories';
import { searchTools } from '../../data/tools';

export function ToolSearchBar({
  placeholder = 'Search 100+ tools (e.g. JPG to PDF, JSON, Password)...',
  size = 'md',
  className = '',
  autoFocus = false,
}: {
  placeholder?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchTools(query).slice(0, 8);
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const goToTool = (slug: string) => {
    setOpen(false);
    setQuery('');
    navigate(`/tools/${slug}`);
  };

  const sizeClass =
    size === 'lg'
      ? 'h-14 text-base pl-12 pr-10 rounded-xl'
      : size === 'sm'
      ? 'h-9 text-xs pl-9 pr-8 rounded-lg'
      : 'h-11 text-sm pl-10 pr-9 rounded-lg';

  const iconSize = size === 'lg' ? 'w-5 h-5 left-4' : size === 'sm' ? 'w-3.5 h-3.5 left-3' : 'w-4 h-4 left-3.5';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Search
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 ${iconSize}`}
        aria-hidden="true"
      />
      <input
        type="search"
        value={query}
        autoFocus={autoFocus}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, results.length - 1)));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) => Math.max(0, prev - 1));
          } else if (e.key === 'Enter' && results[activeIndex]) {
            e.preventDefault();
            goToTool(results[activeIndex].slug);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        aria-label="Search tools"
        className={`w-full border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 dark:focus:border-blue-500 focus:outline-none transition-colors ${sizeClass}`}
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            setOpen(false);
          }}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {open && query.trim().length > 0 && (
        <div className="absolute z-50 left-0 right-0 mt-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] shadow-xl overflow-hidden">
          {results.length === 0 ? (
            <div className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">
              No tools matched "{query}". Try searching by category like "PDF", "Image", or "JSON".
            </div>
          ) : (
            <ul role="listbox" className="divide-y divide-slate-100 dark:divide-[#1B263B] max-h-80 overflow-y-auto">
              {results.map((tool, i) => {
                const cat = getCategoryBySlug(tool.category);
                return (
                  <li key={tool.slug}>
                    <button
                      type="button"
                      onClick={() => goToTool(tool.slug)}
                      onMouseEnter={() => setActiveIndex(i)}
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                        i === activeIndex
                          ? 'bg-blue-500/10 text-slate-900 dark:text-white'
                          : 'hover:bg-slate-50 dark:hover:bg-[#111A2E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {tool.name}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                          {cat?.shortName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tool.shortDescription}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
