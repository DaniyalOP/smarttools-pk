import { Clock, Server } from 'lucide-react';
import { Link } from 'react-router-dom';

export function ComingSoonPanel({
  title,
  reason,
  requirements,
  alternatives = [],
}: {
  title: string;
  reason: string;
  requirements: string[];
  alternatives?: { label: string; to: string }[];
}) {
  return (
    <div className="py-8 max-w-2xl mx-auto text-center space-y-5">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
        <Clock className="w-6 h-6" aria-hidden="true" />
      </div>
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{title} — Coming Soon</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{reason}</p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-5 text-left">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
          <Server className="w-4 h-4 text-blue-500" aria-hidden="true" />
          What is required for real support
        </div>
        <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
          {requirements.map((req) => (
            <li key={req}>{req}</li>
          ))}
        </ul>
      </div>

      {alternatives.length > 0 && (
        <div className="pt-2">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Working alternatives available right now:</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {alternatives.map((alt) => (
              <Link
                key={alt.to}
                to={alt.to}
                className="rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                {alt.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
