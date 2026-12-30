import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ReactNode } from 'react';

type Variant = 'success' | 'error' | 'warning' | 'info';

const STYLES: Record<Variant, string> = {
  success: 'bg-emerald-500/10 border-emerald-500/35 text-emerald-800 dark:text-emerald-200',
  error: 'bg-red-500/10 border-red-500/35 text-red-800 dark:text-red-200',
  warning: 'bg-amber-500/10 border-amber-500/35 text-amber-800 dark:text-amber-200',
  info: 'bg-blue-500/10 border-blue-500/35 text-blue-800 dark:text-blue-200',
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
  progress,
  children,
}: {
  variant?: Variant;
  title?: string;
  progress?: number;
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

  const clampedProgress =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, Math.round(progress)))
      : undefined;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm ${STYLES[variant]}`}
    >
      <div className="flex items-start gap-3">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${ICON_COLOR[variant]}`} aria-hidden="true" />
        <div className="min-w-0 flex-1 leading-relaxed">
          <div className="flex items-center justify-between gap-2">
            {title ? <p className="font-bold">{title}</p> : <span />}
            {clampedProgress !== undefined && (
              <span className="font-mono text-sm font-extrabold tabular-nums">
                {clampedProgress}%
              </span>
            )}
          </div>
          <div>{children}</div>
        </div>
      </div>

      {clampedProgress !== undefined && (
        <div
          className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10"
          role="progressbar"
          aria-valuenow={clampedProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-all duration-300"
            style={{ width: `${clampedProgress}%` }}
          />
        </div>
      )}
    </div>
  );
}
