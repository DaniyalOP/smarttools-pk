import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ReactNode } from 'react';

type Variant = 'success' | 'error' | 'warning' | 'info';

const STYLES: Record<Variant, string> = {
  success: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200',
  error: 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-200',
  warning: 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200',
  info: 'bg-blue-500/10 border-blue-500/30 text-blue-800 dark:text-blue-200',
};

const ICON_COLOR: Record<Variant, string> = {
  success: 'text-emerald-600 dark:text-emerald-400',
  error: 'text-red-600 dark:text-red-400',
  warning: 'text-amber-600 dark:text-amber-400',
  info: 'text-blue-600 dark:text-blue-400',
};

export function StatusBanner({
  variant = 'info',
  title,
  children,
}: {
  variant?: Variant;
  title?: string;
  children: ReactNode;
}) {
  const Icon =
    variant === 'success'
      ? CheckCircle2
      : variant === 'error'
      ? AlertCircle
      : variant === 'warning'
      ? AlertTriangle
      : Info;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${STYLES[variant]}`}
    >
      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${ICON_COLOR[variant]}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
