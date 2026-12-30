import { ChevronRight } from 'lucide-react';
import { type CSSProperties, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ToolCard } from '../components/ui/ToolCard';
import { usePlatform } from '../context/PlatformContext';
import { getCategoryBySlug } from '../data/categories';
import { getToolsByCategory } from '../data/tools';
import { getCategoryVisual } from '../utils/categoryTheme';
import { applySeo } from '../utils/seo';
import { NotFoundPage } from './NotFoundPage';

export function CategoryPage() {
  const { isToolVisible } = usePlatform();
  const { slug } = useParams<{ slug: string }>();
  const category = slug ? getCategoryBySlug(slug) : undefined;
  const tools = category
    ? getToolsByCategory(category.slug).filter((t) => isToolVisible(t.canonicalSlug || t.slug))
    : [];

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
  const visual = getCategoryVisual(category.slug);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-6">
        <Link to="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <Link to="/categories" className="hover:text-slate-900 dark:hover:text-white transition-colors">Categories</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-slate-900 dark:text-white font-medium">{category.name}</span>
      </nav>

      <header className="mb-10 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-start gap-4 max-w-3xl">
          <span
            className={`inline-flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl text-white shrink-0 ${visual.iconBoxBg}`}
            style={{ boxShadow: visual.iconShadow }}
          >
            <CategoryIcon name={category.iconName} className="w-7 h-7 sm:w-8 sm:h-8 text-white drop-shadow-sm" />
          </span>
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {category.name}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {category.description}
            </p>
          </div>
        </div>

        <div
          style={{
            '--tile-bottom': visual.neonBottom,
            '--tile-glow': visual.neonGlow,
          } as CSSProperties}
          className={`tile-3d rounded-2xl border ${visual.cardBorder} ${visual.cardBg} px-6 py-3.5 text-center shrink-0`}
        >
          <div className={`count-3d text-4xl sm:text-5xl tabular-nums ${visual.countColor}`}>
            {tools.length}
          </div>
          <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-white/75">
            Tools Available
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        {tools.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} showCategory={false} />
        ))}
      </div>
    </div>
  );
}
