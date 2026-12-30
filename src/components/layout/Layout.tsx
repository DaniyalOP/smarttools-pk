import { CheckCircle2, Loader2, Megaphone } from 'lucide-react';
import type { ReactNode } from 'react';
import { usePlatform } from '../../context/PlatformContext';
import { useProgress } from '../../context/ProgressContext';
import { Footer } from './Footer';
import { Header } from './Header';

export function Layout({ children }: { children: ReactNode }) {
  const { siteSettings } = usePlatform();
  const { progress } = useProgress();

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-[#0F172A] dark:bg-[#090C10] dark:text-[#F3F6F9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>
      {siteSettings.announcementEnabled && siteSettings.announcementText.trim() && (
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 px-4 py-2 text-center text-xs sm:text-sm font-bold text-white">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2">
            <Megaphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{siteSettings.announcementText}</span>
          </div>
        </div>
      )}
      <Header />

      {/* Live Conversion / Task Percentage Status Bar */}
      {progress && (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-16 z-30 border-b border-emerald-400/50 bg-white/95 dark:bg-[#0b161a]/95 backdrop-blur-md shadow-[0_6px_20px_rgba(16,185,129,0.18)]"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2">
            <div className="flex items-center justify-between gap-3 text-xs sm:text-sm font-bold mb-1.5">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white truncate">
                {progress.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{progress.label}</span>
              </div>
              <span className="font-mono text-sm sm:text-base font-extrabold tabular-nums text-emerald-600 dark:text-emerald-300 shrink-0">
                {progress.percent}%
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
              role="progressbar"
              aria-valuenow={progress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-all duration-300"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
