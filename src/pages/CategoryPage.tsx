import { ChevronRight } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ToolCard } from '../components/ui/ToolCard';
import { getCategoryBySlug } from '../data/categories';
import { getToolsByCategory } from '../data/tools';
import { applySeo } from '../utils/seo';
import { NotFoundPage } from './NotFoundPage';

export function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const category = slug ? getCategoryBySlug(slug) : undefined;
  const tools = category ? getToolsByCategory(category.slug) : [];

  useEffect(() => {
    if (category) {
      applySeo({
        title: `${category.name} – Free Online Utilities | SmartTools PK`,
        description: category.metaDescription,
        canonicalPath: `/category/${category.slug}`,
      });
    }
  }, [category]);

  if (!category) return <NotFoundPage />;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-6">
        <Link to="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <Link to="/categories" className="hover:text-slate-900 dark:hover:text-white transition-colors">Categories</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-slate-900 dark:text-white font-medium">{category.name}</span>
      </nav>

      <header className="mb-10 max-w-3xl">
        <div className="flex items-center gap-3 mb-3">
          <CategoryIcon name={category.iconName} className={`w-7 h-7 ${category.accent}`} />
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {tools.length} tools
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          {category.name}
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          {category.description}
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        {tools.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} showCategory={false} />
        ))}
      </div>
    </div>
  );
}
