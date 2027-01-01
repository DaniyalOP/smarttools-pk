import { Menu, Moon, ShieldCheck, Sun, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { ToolSearchBar } from '../ui/ToolSearchBar';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/all-tools', label: 'All Tools' },
  { to: '/categories', label: 'Categories' },
  { to: '/category/finance', label: 'Finance' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
  { to: '/admin', label: 'Admin' },
];

export function Header() {
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-[#222B38] bg-[#F4F6F9]/85 dark:bg-[#090C10]/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-600/30">
            <Wrench className="w-4 h-4" aria-hidden="true" />
          </span>
          <span>SmartTools <span className="text-emerald-600 dark:text-emerald-400">PK</span></span>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-5">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                link.to === '/admin'
                  ? `inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-amber-400 bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        : 'border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                    }`
                  : `text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`
              }
            >
              {link.to === '/admin' && <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
              {link.label}
            </NavLink>
          ))}
        </nav>

        {/* Search + Theme + Mobile Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden md:block w-56 xl:w-72">
            <ToolSearchBar size="sm" placeholder="Search tools..." />
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19212C] transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#11161D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19212C] transition-colors cursor-pointer shrink-0"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-[#222B38] bg-white dark:bg-[#0E1319] px-4 py-4 space-y-4">
          <div className="md:hidden">
            <ToolSearchBar size="md" placeholder="Search tools..." />
          </div>
          <nav aria-label="Mobile navigation" className="grid gap-1">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  link.to === '/admin'
                    ? `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors ${
                        isActive
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                      }`
                    : `rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#19212C]'
                      }`
                }
              >
                {link.to === '/admin' && <ShieldCheck className="w-4 h-4" aria-hidden="true" />}
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
