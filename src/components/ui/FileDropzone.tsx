import { Upload, X } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { formatBytes } from '../../utils/format';
import { StatusBanner } from './StatusBanner';

interface FileDropzoneProps {
  accept?: string;
  multiple?: boolean;
  maxSizeMB?: number;
  label?: string;
  hint?: string;
  onFiles: (files: File[]) => void;
  files?: File[];
  onRemoveFile?: (index: number) => void;
  onClear?: () => void;
}

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true;
  const rules = accept.split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule);
    if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1));
    return mime === rule;
  });
}

export function FileDropzone({
  accept,
  multiple = false,
  maxSizeMB = 30,
  label = 'Drop file here or click to browse',
  hint,
  onFiles,
  files = [],
  onRemoveFile,
  onClear,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndEmit = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const maxBytes = maxSizeMB * 1024 * 1024;
    const valid: File[] = [];
    const problems: string[] = [];

    const incoming = multiple ? Array.from(fileList) : [fileList[0]];
    for (const file of incoming) {
      if (!matchesAccept(file, accept)) {
        problems.push(`"${file.name}" does not match the accepted format (${accept}).`);
        continue;
      }
      if (file.size > maxBytes) {
        problems.push(`"${file.name}" (${formatBytes(file.size)}) exceeds the ${maxSizeMB} MB browser limit.`);
        continue;
      }
      valid.push(file);
    }

    if (problems.length > 0) setError(problems.join(' '));
    if (valid.length > 0) onFiles(valid);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    validateAndEmit(e.dataTransfer.files);
  };

  const hasFiles = files.length > 0;
  const collapseSingle = hasFiles && !multiple;

  return (
    <div className="space-y-2.5">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          validateAndEmit(e.target.files);
          e.target.value = '';
        }}
      />

      {collapseSingle ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm transition-colors ${
            dragging
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-slate-200 dark:border-[#1B263B] bg-slate-50/90 dark:bg-[#0A101D]'
          }`}
        >
          <div className="min-w-0 flex-1 flex items-center gap-2">
            <Upload className="w-4 h-4 shrink-0 text-emerald-500" aria-hidden="true" />
            <span className="truncate font-semibold text-slate-900 dark:text-slate-100">{files[0].name}</span>
            <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {formatBytes(files[0].size)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-lg border border-slate-300 dark:border-[#2a3b57] bg-white dark:bg-[#111926] hover:bg-slate-100 dark:hover:bg-[#182436] px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              Change
            </button>
            {onRemoveFile && (
              <button
                type="button"
                onClick={() => onRemoveFile(0)}
                aria-label={`Remove ${files[0].name}`}
                className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex items-center justify-center rounded-xl border-2 border-dashed text-center transition-colors cursor-pointer ${
            hasFiles
              ? 'flex-row gap-2 px-4 py-2.5'
              : 'flex-col px-4 py-7 sm:py-10'
          } ${
            dragging
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-slate-300 dark:border-[#24324E] bg-slate-50/70 dark:bg-[#0A101D] hover:border-blue-500/60 hover:bg-blue-500/5'
          }`}
        >
          <Upload
            className={`${hasFiles ? 'w-4 h-4' : 'w-7 h-7 mb-2.5'} text-blue-600 dark:text-blue-400 shrink-0`}
            aria-hidden="true"
          />
          <p className={`${hasFiles ? 'text-xs' : 'text-sm'} font-semibold text-slate-900 dark:text-slate-100`}>
            {hasFiles ? 'Add more files (tap or drop)' : label}
          </p>
          {!hasFiles && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {hint || `Max ${maxSizeMB} MB per file · Processed locally in your browser`}
            </p>
          )}
        </div>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      {!collapseSingle && files.length > 0 && (
        <div className="rounded-lg border border-slate-200 dark:border-[#1B263B] divide-y divide-slate-200 dark:divide-[#1B263B] bg-white dark:bg-[#0D1424]">
          {files.map((file, idx) => (
            <div key={`${file.name}-${idx}`} className="flex items-center justify-between gap-2 px-3 py-2 text-xs sm:text-sm">
              <div className="min-w-0 flex-1 flex items-center gap-2">
                <span className="truncate font-medium text-slate-900 dark:text-slate-100">{file.name}</span>
                <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatBytes(file.size)}
                </span>
              </div>
              {onRemoveFile && (
                <button
                  type="button"
                  onClick={() => onRemoveFile(idx)}
                  aria-label={`Remove ${file.name}`}
                  className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          {onClear && files.length > 1 && (
            <div className="px-3 py-1.5 text-right">
              <button
                type="button"
                onClick={onClear}
                className="text-xs font-medium text-slate-500 hover:text-red-500 transition-colors cursor-pointer"
              >
                Clear all files
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
