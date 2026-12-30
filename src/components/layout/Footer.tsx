import { Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../../data/categories';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#06080B]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 text-base font-extrabold text-slate-900 dark:text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>SmartTools <span className="text-emerald-600 dark:text-emerald-400">PK</span></span>
            </Link>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs">
              Fast, free, privacy-first browser utilities for invoices, CVs, passport photos, images, PDFs, text, tax, and daily work.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Popular Categories</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              {CATEGORIES.slice(0, 6).map((cat) => (
                <li key={cat.slug}>
                  <Link to={`/category/${cat.slug}`} className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">More Categories</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              {CATEGORIES.slice(6).map((cat) => (
                <li key={cat.slug}>
                  <Link to={`/category/${cat.slug}`} className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Platform</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/all-tools" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">All Tools</Link></li>
              <li><Link to="/admin" className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors font-medium">Admin Panel</Link></li>
              <li><Link to="/about" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Contact Us</Link></li>
              <li><Link to="/faq" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">FAQ</Link></li>
              <li><Link to="/privacy" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Terms of Service</Link></li>
              <li><Link to="/disclaimer" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Disclaimer</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200 dark:border-[#222B38] pt-6 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} SmartTools PK. All tools run locally in your browser where supported.</p>
          <p>No account required · No hidden file uploads</p>
        </div>
      </div>
    </footer>
  );
}
