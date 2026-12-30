import { Megaphone } from 'lucide-react';
import type { ReactNode } from 'react';
import { usePlatform } from '../../context/PlatformContext';
import { Footer } from './Footer';
import { Header } from './Header';

export function Layout({ children }: { children: ReactNode }) {
  const { siteSettings } = usePlatform();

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
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
