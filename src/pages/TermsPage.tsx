import { useEffect } from 'react';
import { applySeo } from '../utils/seo';

export function TermsPage() {
  useEffect(() => {
    applySeo({
      title: 'Terms of Service | SmartTools PK',
      description: 'Terms and acceptable use conditions for using the free online utilities on SmartTools PK.',
      canonicalPath: '/terms',
    });
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
      <header className="mb-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Terms of Service</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 2026</p>
      </header>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">1. Acceptable Use</h2>
        <p>Use SmartTools PK utilities only with files, documents, and data that you own or are legally authorized to process.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">2. No Warranty</h2>
        <p>All tools are provided "as is" without warranties of uninterrupted availability or suitability for critical production workflows. Always keep backups of original files.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">3. Security & Verification</h2>
        <p>Developer inspection tools such as JWT Decoder inspect data publicly without cryptographic signature verification. Do not rely on decoded browser previews for security decisions.</p>
      </section>
    </div>
  );
}
