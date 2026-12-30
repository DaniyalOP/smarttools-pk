import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { copyToClipboard } from '../../utils/format';

export function CopyButton({
  value,
  label = 'Copy',
  className = '',
  size = 'sm',
}: {
  value: string;
  label?: string;
  className?: string;
  size?: 'xs' | 'sm';
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value) return;
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const padding = size === 'xs' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-xs font-medium';

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!value}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#152038] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${padding} ${className}`}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
          Copied
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          {label}
        </>
      )}
    </button>
  );
}
