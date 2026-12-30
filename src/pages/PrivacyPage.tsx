import { useEffect } from 'react';
import { applySeo } from '../utils/seo';

export function PrivacyPage() {
  useEffect(() => {
    applySeo({
      title: 'Privacy Policy | SmartTools PK',
      description: 'How SmartTools PK protects your privacy through local browser processing and zero hidden file uploads.',
      canonicalPath: '/privacy',
    });
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
      <header className="mb-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Privacy Policy</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 2026</p>
      </header>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">1. Local Browser Processing</h2>
        <p>SmartTools PK processes uploaded images, PDFs, audio, video, archives, hashes, and text locally inside your browser using native Web APIs. We do not transmit your private files to remote servers.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">2. Local Storage & Preferences</h2>
        <p>We store only your light/dark theme preference inside browser localStorage. No tracking cookies or advertising scripts are loaded by default.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">3. Future Optional Services</h2>
        <p>If server-side processing or analytics are ever enabled in future deployments, they will require explicit disclosure and user consent before files leave your device.</p>
      </section>
    </div>
  );
}
