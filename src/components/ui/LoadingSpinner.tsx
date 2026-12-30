import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading tool...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-slate-500 dark:text-slate-400">
      <Loader2 className="w-6 h-6 animate-spin text-blue-500 mb-3" aria-hidden="true" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
