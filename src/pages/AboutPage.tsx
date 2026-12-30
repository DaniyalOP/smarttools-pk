import { Lock, Layers, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getPrimaryUniqueTools } from '../data/tools';
import { applySeo } from '../utils/seo';

export function AboutPage() {
  const count = getPrimaryUniqueTools().length;

  useEffect(() => {
    applySeo({
      title: 'About SmartTools PK – Privacy-First Online Utilities',
      description: 'Learn how SmartTools PK delivers free browser-based utilities with honest limitations and zero hidden file uploads.',
      canonicalPath: '/about',
    });
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <header>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          About SmartTools PK
        </h1>
        <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          SmartTools PK brings {count}+ practical utilities for images, PDFs, text, development,
          calculators, unit conversions, colors, SEO, audio, video, and files together in one fast,
          clean web application.
        </p>
      </header>

      <div className="grid gap-6 sm:grid-cols-3">
        {[
          { icon: Lock, title: 'Local Processing', text: 'Your files and text remain in browser memory. We do not secretly upload private files to third-party servers.' },
          { icon: ShieldCheck, title: 'Honest Capabilities', text: 'Features requiring heavy WebAssembly encoders or backend tools are marked Coming Soon instead of simulating results.' },
          { icon: Layers, title: 'Unified Platform', text: 'Every tool shares one consistent interface, keyboard-friendly controls, and light/dark theme support.' },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-5">
            <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-3" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{text}</p>
          </div>
        ))}
      </div>

      <section className="space-y-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Our Principles</h2>
        <p>
          Many utility websites bury simple tasks under pop-ups, slow redirects, fake countdowns, or
          unclear data handling. SmartTools PK focuses on speed, clean typography, accessibility, and
          straightforward browser-native engineering using standards such as Canvas, Web Crypto, Web Audio,
          DOMParser, pdf-lib, PDF.js, and JSZip.
        </p>
        <p className="pt-2">
          Ready to explore? Browse <Link to="/all-tools" className="text-blue-600 dark:text-blue-400 hover:underline">all available tools</Link> or{' '}
          <Link to="/contact" className="text-blue-600 dark:text-blue-400 hover:underline">suggest a new utility</Link>.
        </p>
      </section>
    </div>
  );
}
