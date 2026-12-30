import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ToolSearchBar } from '../components/ui/ToolSearchBar';
import { applySeo } from '../utils/seo';

export function NotFoundPage() {
  useEffect(() => {
    applySeo({
      title: 'Page Not Found (404) | SmartTools PK',
      description: 'The requested page could not be found. Search SmartTools PK to find the utility you need.',
    });
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center space-y-6">
      <p className="font-mono text-sm font-semibold text-blue-600 dark:text-blue-400">404</p>
      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
        Page Not Found
      </h1>
      <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
        We couldn’t find that page or tool. Search below or head back to the directory.
      </p>
      <div className="max-w-md mx-auto">
        <ToolSearchBar size="md" placeholder="Search for a tool..." />
      </div>
      <div className="flex justify-center gap-3 pt-2">
        <Link to="/" className="rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors">
          Back to Home
        </Link>
        <Link to="/all-tools" className="rounded-lg border border-slate-200 dark:border-[#1B263B] px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#152038] transition-colors">
          Browse All Tools
        </Link>
      </div>
    </div>
  );
}
