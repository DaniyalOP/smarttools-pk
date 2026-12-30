import { useEffect } from 'react';
import { applySeo } from '../utils/seo';

export function DisclaimerPage() {
  useEffect(() => {
    applySeo({
      title: 'Disclaimer | SmartTools PK',
      description: 'Accuracy and technical limitation disclaimers for calculators, converters, media, and inspection utilities.',
      canonicalPath: '/disclaimer',
    });
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
      <header className="mb-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Disclaimer</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 2026</p>
      </header>
      <p>
        Tax, GST, percentage, and unit calculations are provided for informational convenience. Always
        confirm official tax rates and regulatory calculations with a qualified professional or relevant
        authority (such as FBR for Pakistan tax rules).
      </p>
      <p>
        Media conversions depend on your browser’s supported codecs and memory limits. Large files may
        require dedicated desktop software such as FFmpeg or qpdf.
      </p>
    </div>
  );
}
