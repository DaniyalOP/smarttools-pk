import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { HOMEPAGE_FAQS } from '../data/faqs';
import { applySeo } from '../utils/seo';

export function FaqPage() {
  useEffect(() => {
    applySeo({
      title: 'Frequently Asked Questions | SmartTools PK',
      description: 'Answers to common questions about privacy, file limits, supported formats, and browser-based processing.',
      canonicalPath: '/faq',
    });
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          Frequently Asked Questions
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Everything you need to know about SmartTools PK.
        </p>
      </header>
      <div className="divide-y divide-slate-200 dark:divide-[#1B263B] border-y border-slate-200 dark:border-[#1B263B]">
        {HOMEPAGE_FAQS.map((faq) => (
          <details key={faq.question} open className="py-5">
            <summary className="cursor-pointer text-base font-semibold text-slate-900 dark:text-white">
              {faq.question}
            </summary>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {faq.answer}
            </p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-sm text-slate-600 dark:text-slate-400">
        Still have a question? <Link to="/contact" className="text-blue-600 dark:text-blue-400 hover:underline">Contact us</Link>.
      </p>
    </div>
  );
}
