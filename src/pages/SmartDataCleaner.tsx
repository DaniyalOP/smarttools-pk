import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  Lock,
  Mail,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import Papa from 'papaparse';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileDropzone } from '../components/ui/FileDropzone';
import { StatusBanner } from '../components/ui/StatusBanner';
import { ToolPageShell } from '../components/ui/ToolPageShell';
import { useProgress } from '../context/ProgressContext';
import { getToolBySlug } from '../data/tools';
import { formatBytes } from '../utils/format';
import { applySeo } from '../utils/seo';
import { NotFoundPage } from './NotFoundPage';

type DataFormat = 'csv' | 'tsv' | 'json';
type InputFormatChoice = 'auto' | DataFormat;
type DataRow = Record<string, string>;

interface DatasetState {
  columns: string[];
  rows: DataRow[];
  sourceName: string;
  format: DataFormat;
  originalBytes: number;
}

interface IssueSummary {
  duplicateRowIndices: Set<number>;
  emptyRowIndices: Set<number>;
  duplicateCount: number;
  emptyRowCount: number;
  emptyCellCount: number;
  extraSpaceCount: number;
  dateCount: number;
  unnormalizedEmailCount: number;
  invalidEmailCount: number;
  totalIssues: number;
}

const MAX_MB = 10;
const MAX_BYTES = MAX_MB * 1024 * 1024;
const PAGE_SIZE = 50;
const MAX_UNDO = 15;

const SAMPLE_CSV = `id,name,email,signup_date,city,amount
1,  Ali Khan  ,ALI.KHAN@EXAMPLE.COM,03/15/2025,Lahore,4500
2,Sara Ahmed,sara@example.com,2025-03-16,Karachi,3200
1,Ali Khan,ali.khan@example.com,03/15/2025,Lahore,4500
3,Usman   Tariq,invalid-email@,15-03-2025,Islamabad,
4,Hina  Malik,  Hina.Malik@Gmail.Com ,March 20, 2025,Rawalpindi,7800
,,,,,
5,Zainab Raza,zainab@pktools.org,2025/04/01,Multan,5100
6,Bilal Siddiqui,bilal.s@example.net,2025-04-02T14:30:00Z,Peshawar,2950
2,Sara Ahmed,sara@example.com,2025-03-16,Karachi,3200
7,Ayesha Noor,ayesha@@domain.com,04/05/2025,  Faisalabad ,6400`;

const EMAIL_COLUMN_RE = /e[-_ ]?mail/i;
const STRICT_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const CANONICAL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TS_RE = /^(\d{4}-\d{2}-\d{2})T[\d:.+-]+Z?$/i;
const YMD_SEP_RE = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/;
const NUM_DATE_RE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/;
const MONTH_NAME_RE = /^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/;
const DAY_MONTH_NAME_RE = /^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s-,]+(\d{4})$/;

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Returns canonical YYYY-MM-DD if the input looks like a non-canonical date,
 * or null if it is already YYYY-MM-DD or not a recognized date value.
 */
function parseNonCanonicalDate(raw: string): string | null {
  const s = raw.trim();
  if (!s || CANONICAL_DATE_RE.test(s)) return null;

  const iso = ISO_TS_RE.exec(s);
  if (iso) {
    const [y, m, d] = iso[1].split('-').map(Number);
    return isValidCalendarDate(y, m, d) ? iso[1] : null;
  }

  const ymd = YMD_SEP_RE.exec(s);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]);
    const d = Number(ymd[3]);
    return isValidCalendarDate(y, m, d) ? `${y}-${pad2(m)}-${pad2(d)}` : null;
  }

  const num = NUM_DATE_RE.exec(s);
  if (num) {
    const a = Number(num[1]);
    const b = Number(num[2]);
    let y = Number(num[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    const sep = s.includes('-') ? '-' : s.includes('.') ? '.' : '/';
    // Infer DD/MM vs MM/DD unambiguously when one side exceeds 12; otherwise default to DD/MM for '-' / '.' and MM/DD for '/'
    let month: number;
    let day: number;
    if (a > 12 && b <= 12) {
      day = a;
      month = b;
    } else if (b > 12 && a <= 12) {
      month = a;
      day = b;
    } else if (sep === '-' || sep === '.') {
      day = a;
      month = b;
    } else {
      month = a;
      day = b;
    }
    return isValidCalendarDate(y, month, day) ? `${y}-${pad2(month)}-${pad2(day)}` : null;
  }

  const mdy = MONTH_NAME_RE.exec(s);
  if (mdy) {
    const month = MONTH_MAP[mdy[1].toLowerCase()];
    const day = Number(mdy[2]);
    const y = Number(mdy[3]);
    if (month && isValidCalendarDate(y, month, day)) {
      return `${y}-${pad2(month)}-${pad2(day)}`;
    }
  }

  const dmy = DAY_MONTH_NAME_RE.exec(s);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = MONTH_MAP[dmy[2].toLowerCase()];
    const y = Number(dmy[3]);
    if (month && isValidCalendarDate(y, month, day)) {
      return `${y}-${pad2(month)}-${pad2(day)}`;
    }
  }

  return null;
}

function hasExtraSpaces(value: string): boolean {
  if (!value) return false;
  return value !== value.trim() || /\s{2,}/.test(value) || /[\t\r\n]/.test(value);
}

function cleanSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function isEmailCandidate(colName: string, value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return EMAIL_COLUMN_RE.test(colName) || trimmed.includes('@');
}

function classifyEmail(colName: string, value: string): 'ok' | 'unnormalized' | 'invalid' {
  const trimmed = value.trim();
  if (!trimmed || !isEmailCandidate(colName, value)) return 'ok';
  if (!STRICT_EMAIL_RE.test(trimmed)) return 'invalid';
  if (value !== trimmed.toLowerCase()) return 'unnormalized';
  return 'ok';
}

function isRowEmpty(row: DataRow, columns: string[]): boolean {
  return columns.every((col) => (row[col] ?? '').trim() === '');
}

function rowSignature(row: DataRow, columns: string[]): string {
  return columns.map((col) => cleanSpaces(row[col] ?? '').toLowerCase()).join('\u001f');
}

function stringifyCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return '';
  }
}

function detectFormat(text: string, fileName?: string, choice: InputFormatChoice = 'auto'): DataFormat {
  if (choice !== 'auto') return choice;
  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.tsv')) return 'tsv';
  if (lower.endsWith('.csv')) return 'csv';

  const trimmed = text.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) return 'json';
  const firstLine = trimmed.split(/\r?\n/, 1)[0] ?? '';
  if (firstLine.includes('\t') && firstLine.split('\t').length >= firstLine.split(',').length) {
    return 'tsv';
  }
  return 'csv';
}

function parseDataset(text: string, format: DataFormat, sourceName: string, originalBytes: number): DatasetState {
  if (!text.trim()) {
    throw new Error('The input data is empty. Upload a file or paste CSV, JSON, or TSV content.');
  }

  if (format === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('Could not parse JSON. Make sure the file or pasted text is valid JSON.');
    }

    let records: unknown[] | null = null;
    if (Array.isArray(parsed)) {
      records = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.data)) {
        records = obj.data;
      } else {
        const firstArray = Object.values(obj).find((v) => Array.isArray(v));
        records = Array.isArray(firstArray) ? firstArray : [obj];
      }
    }

    if (!records || records.length === 0) {
      throw new Error('JSON did not contain any rows to clean.');
    }

    // Support array of arrays (first row treated as headers)
    if (Array.isArray(records[0])) {
      const matrix = records as unknown[][];
      const headerRow = matrix[0].map((h, i) => cleanSpaces(stringifyCell(h)) || `column_${i + 1}`);
      const cols = ensureUniqueColumns(headerRow);
      const rows: DataRow[] = matrix.slice(1).map((arr) => {
        const r: DataRow = {};
        cols.forEach((c, idx) => {
          r[c] = stringifyCell(arr[idx]);
        });
        return r;
      });
      return { columns: cols, rows, sourceName, format, originalBytes };
    }

    const colSet = new Set<string>();
    const normalizedObjects = records.map((item) => {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const rec = item as Record<string, unknown>;
        Object.keys(rec).forEach((k) => colSet.add(k));
        return rec;
      }
      colSet.add('value');
      return { value: item };
    });

    const columns = ensureUniqueColumns(Array.from(colSet));
    const rows: DataRow[] = normalizedObjects.map((rec) => {
      const r: DataRow = {};
      columns.forEach((c) => {
        r[c] = stringifyCell(rec[c]);
      });
      return r;
    });

    return { columns, rows, sourceName, format, originalBytes };
  }

  // CSV / TSV via PapaParse (100% client-side)
  const result = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: false,
    delimiter: format === 'tsv' ? '\t' : '',
  });

  const fatalError = result.errors.find((e) => e.type === 'Delimiter' && result.data.length === 0);
  if (fatalError || result.data.length === 0) {
    throw new Error(`Could not parse ${format.toUpperCase()} data. Check the delimiter and formatting.`);
  }

  const rawRows = result.data;
  const headerIdx = rawRows.findIndex((r) => r.some((cell) => stringifyCell(cell).trim() !== ''));
  if (headerIdx === -1) {
    throw new Error('No header row found in the uploaded data.');
  }

  const headerCells = rawRows[headerIdx];
  const maxWidth = rawRows.slice(headerIdx).reduce((max, r) => Math.max(max, r.length), headerCells.length);
  const rawCols: string[] = [];
  for (let i = 0; i < maxWidth; i += 1) {
    const label = cleanSpaces(stringifyCell(headerCells[i]));
    rawCols.push(label || `column_${i + 1}`);
  }
  const columns = ensureUniqueColumns(rawCols);

  const bodyRows = rawRows.slice(headerIdx + 1);
  // Drop only a single trailing artifact blank line produced by a final newline
  while (bodyRows.length > 0 && bodyRows[bodyRows.length - 1].length === 1 && bodyRows[bodyRows.length - 1][0] === '') {
    bodyRows.pop();
  }

  const rows: DataRow[] = bodyRows.map((arr) => {
    const r: DataRow = {};
    columns.forEach((col, idx) => {
      r[col] = stringifyCell(arr[idx]);
    });
    return r;
  });

  return { columns, rows, sourceName, format, originalBytes };
}

function ensureUniqueColumns(cols: string[]): string[] {
  const seen = new Map<string, number>();
  return cols.map((col) => {
    const base = col || 'column';
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

function scanIssues(columns: string[], rows: DataRow[]): IssueSummary {
  const duplicateRowIndices = new Set<number>();
  const emptyRowIndices = new Set<number>();
  const seen = new Set<string>();

  let emptyCellCount = 0;
  let extraSpaceCount = 0;
  let dateCount = 0;
  let unnormalizedEmailCount = 0;
  let invalidEmailCount = 0;

  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    if (isRowEmpty(row, columns)) {
      emptyRowIndices.add(r);
      continue;
    }

    const sig = rowSignature(row, columns);
    if (seen.has(sig)) {
      duplicateRowIndices.add(r);
    } else {
      seen.add(sig);
    }

    for (let c = 0; c < columns.length; c += 1) {
      const col = columns[c];
      const val = row[col] ?? '';
      if (val.trim() === '') {
        emptyCellCount += 1;
        continue;
      }
      if (hasExtraSpaces(val)) extraSpaceCount += 1;
      if (parseNonCanonicalDate(val) !== null) dateCount += 1;
      const emailStatus = classifyEmail(col, val);
      if (emailStatus === 'unnormalized') unnormalizedEmailCount += 1;
      if (emailStatus === 'invalid') invalidEmailCount += 1;
    }
  }

  const duplicateCount = duplicateRowIndices.size;
  const emptyRowCount = emptyRowIndices.size;
  const totalIssues =
    duplicateCount +
    emptyRowCount +
    emptyCellCount +
    extraSpaceCount +
    dateCount +
    unnormalizedEmailCount +
    invalidEmailCount;

  return {
    duplicateRowIndices,
    emptyRowIndices,
    duplicateCount,
    emptyRowCount,
    emptyCellCount,
    extraSpaceCount,
    dateCount,
    unnormalizedEmailCount,
    invalidEmailCount,
    totalIssues,
  };
}

function cloneRows(rows: DataRow[]): DataRow[] {
  return rows.map((r) => ({ ...r }));
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function makeBaseName(sourceName: string): string {
  const cleaned = sourceName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'smarttools-data';
}

export function SmartDataCleanerWorkspace() {
  const { setTaskProgress, completeTaskProgress } = useProgress();

  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [formatChoice, setFormatChoice] = useState<InputFormatChoice>('auto');
  const [pasteText, setPasteText] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fillValue, setFillValue] = useState('N/A');
  const [page, setPage] = useState(0);

  const originalRef = useRef<DatasetState | null>(null);
  const [dataset, setDataset] = useState<DatasetState | null>(null);
  const [history, setHistory] = useState<DataRow[][]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const issues = useMemo(() => {
    if (!dataset) return null;
    return scanIssues(dataset.columns, dataset.rows);
  }, [dataset]);

  const totalPages = useMemo(() => {
    if (!dataset) return 1;
    return Math.max(1, Math.ceil(dataset.rows.length / PAGE_SIZE));
  }, [dataset]);

  useEffect(() => {
    if (page >= totalPages) setPage(Math.max(0, totalPages - 1));
  }, [page, totalPages]);

  const loadRawText = useCallback(
    (raw: string, sourceName: string, choice: InputFormatChoice = 'auto') => {
      setError(null);
      setNotice(null);
      const byteLength = new Blob([raw]).size;
      if (byteLength > MAX_BYTES) {
        setError(`Data size (${formatBytes(byteLength)}) exceeds the ${MAX_MB} MB browser limit.`);
        return;
      }

      setIsProcessing(true);
      setTaskProgress('Parsing data on your device...', 35);

      window.setTimeout(() => {
        try {
          const detected = detectFormat(raw, sourceName, choice);
          const parsed = parseDataset(raw, detected, sourceName, byteLength);
          const snapshot: DatasetState = {
            ...parsed,
            rows: cloneRows(parsed.rows),
          };
          originalRef.current = snapshot;
          setDataset({
            ...parsed,
            rows: cloneRows(parsed.rows),
          });
          setHistory([]);
          setPage(0);
          setNotice(
            `Loaded ${parsed.rows.length.toLocaleString()} rows × ${parsed.columns.length} columns (${detected.toUpperCase()}). Original data stays untouched.`,
          );
          completeTaskProgress(`Loaded ${parsed.rows.length.toLocaleString()} rows`);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to read this dataset.');
          completeTaskProgress('Parse error');
        } finally {
          setIsProcessing(false);
        }
      }, 20);
    },
    [completeTaskProgress, setTaskProgress],
  );

  const handleFiles = useCallback(
    (files: File[]) => {
      const file = files[0];
      if (!file) return;
      setError(null);
      setNotice(null);
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" (${formatBytes(file.size)}) exceeds the ${MAX_MB} MB limit.`);
        return;
      }
      setUploadedFiles([file]);
      setTaskProgress(`Reading ${file.name}...`, 15);
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        loadRawText(text, file.name, formatChoice);
      };
      reader.onerror = () => {
        setError('Could not read the selected file on your device.');
      };
      reader.readAsText(file);
    },
    [formatChoice, loadRawText, setTaskProgress],
  );

  const handleParsePaste = () => {
    loadRawText(pasteText, 'pasted-data', formatChoice);
  };

  const handleLoadSample = () => {
    setPasteText(SAMPLE_CSV);
    setFormatChoice('csv');
    loadRawText(SAMPLE_CSV, 'sample-customers.csv', 'csv');
  };

  const applyTransform = useCallback(
    (label: string, fn: (rows: DataRow[], columns: string[]) => DataRow[]) => {
      if (!dataset) return;
      setError(null);
      setTaskProgress(label, 50);
      const nextRows = fn(dataset.rows, dataset.columns);
      setHistory((prev) => [...prev.slice(-(MAX_UNDO - 1)), cloneRows(dataset.rows)]);
      setDataset({ ...dataset, rows: nextRows });
      setNotice(label);
      completeTaskProgress(label);
    },
    [completeTaskProgress, dataset, setTaskProgress],
  );

  const handleRemoveDuplicates = () => {
    applyTransform('Removed duplicate rows', (rows, cols) => {
      const seen = new Set<string>();
      return rows.filter((row) => {
        if (isRowEmpty(row, cols)) return true;
        const sig = rowSignature(row, cols);
        if (seen.has(sig)) return false;
        seen.add(sig);
        return true;
      });
    });
  };

  const handleDropEmptyRows = () => {
    applyTransform('Dropped empty rows', (rows, cols) => rows.filter((row) => !isRowEmpty(row, cols)));
  };

  const handleFillEmptyCells = () => {
    const replacement = fillValue.trim() || 'N/A';
    applyTransform(`Filled blank cells with "${replacement}"`, (rows, cols) =>
      rows.map((row) => {
        if (isRowEmpty(row, cols)) return { ...row };
        const copy: DataRow = { ...row };
        cols.forEach((c) => {
          if ((copy[c] ?? '').trim() === '') copy[c] = replacement;
        });
        return copy;
      }),
    );
  };

  const handleTrimSpaces = () => {
    applyTransform('Trimmed extra whitespace', (rows, cols) =>
      rows.map((row) => {
        const copy: DataRow = { ...row };
        cols.forEach((c) => {
          copy[c] = cleanSpaces(copy[c] ?? '');
        });
        return copy;
      }),
    );
  };

  const handleStandardizeDates = () => {
    applyTransform('Standardized dates to YYYY-MM-DD', (rows, cols) =>
      rows.map((row) => {
        const copy: DataRow = { ...row };
        cols.forEach((c) => {
          const parsed = parseNonCanonicalDate(copy[c] ?? '');
          if (parsed !== null) copy[c] = parsed;
        });
        return copy;
      }),
    );
  };

  const handleNormalizeEmails = () => {
    applyTransform('Normalized valid email addresses', (rows, cols) =>
      rows.map((row) => {
        const copy: DataRow = { ...row };
        cols.forEach((c) => {
          if (classifyEmail(c, copy[c] ?? '') === 'unnormalized') {
            copy[c] = (copy[c] ?? '').trim().toLowerCase();
          }
        });
        return copy;
      }),
    );
  };

  const handleDropInvalidEmails = () => {
    applyTransform('Removed rows with invalid emails', (rows, cols) =>
      rows.filter((row) => cols.every((c) => classifyEmail(c, row[c] ?? '') !== 'invalid')),
    );
  };

  const handleFixAll = () => {
    applyTransform('Fixed spaces, empty rows, duplicates, dates & emails', (rows, cols) => {
      const seen = new Set<string>();
      const cleaned: DataRow[] = [];
      for (const row of rows) {
        if (isRowEmpty(row, cols)) continue;
        const copy: DataRow = {};
        for (const c of cols) {
          let val = cleanSpaces(row[c] ?? '');
          const iso = parseNonCanonicalDate(val);
          if (iso !== null) val = iso;
          if (classifyEmail(c, val) === 'unnormalized') val = val.toLowerCase();
          copy[c] = val;
        }
        const sig = rowSignature(copy, cols);
        if (seen.has(sig)) continue;
        seen.add(sig);
        cleaned.push(copy);
      }
      return cleaned;
    });
  };

  const handleUndo = () => {
    if (!dataset || history.length === 0) return;
    const prevRows = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setDataset({ ...dataset, rows: prevRows });
    setNotice('Undid last change.');
  };

  const handleResetOriginal = () => {
    if (!originalRef.current) return;
    setDataset({
      ...originalRef.current,
      rows: cloneRows(originalRef.current.rows),
    });
    setHistory([]);
    setPage(0);
    setNotice('Restored untouched original dataset.');
  };

  const handleChangeData = () => {
    originalRef.current = null;
    setDataset(null);
    setUploadedFiles([]);
    setHistory([]);
    setPage(0);
    setError(null);
    setNotice(null);
  };

  const handleExportCsv = () => {
    if (!dataset) return;
    setTaskProgress('Exporting clean CSV...', 70);
    const csv = Papa.unparse({ fields: dataset.columns, data: dataset.rows });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `${makeBaseName(dataset.sourceName)}-cleaned.csv`);
    setNotice('Clean CSV downloaded from your device.');
    completeTaskProgress('CSV exported');
  };

  const handleExportJson = () => {
    if (!dataset) return;
    setTaskProgress('Exporting clean JSON...', 70);
    const json = JSON.stringify(dataset.rows, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    triggerDownload(blob, `${makeBaseName(dataset.sourceName)}-cleaned.json`);
    setNotice('Clean JSON downloaded from your device.');
    completeTaskProgress('JSON exported');
  };

  const pageRows = useMemo(() => {
    if (!dataset) return [];
    const start = page * PAGE_SIZE;
    return dataset.rows.slice(start, start + PAGE_SIZE).map((row, idx) => ({
      row,
      globalIndex: start + idx,
    }));
  }, [dataset, page]);

  const originalRowCount = originalRef.current?.rows.length ?? 0;

  return (
    <div className="space-y-4">
      {/* Privacy Guarantee Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300/60 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-950/40 px-3.5 py-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300">
          <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>🔒 Processed on your device · Nothing uploaded</span>
        </div>
        <span className="text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-300/80">
          CSV · JSON · TSV · Max {MAX_MB} MB
        </span>
      </div>

      {/* Input Zone (hidden once dataset is loaded to keep mobile workspace single-screen) */}
      {!dataset && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-100/80 dark:bg-[#0A101D] p-1 gap-1">
              <button
                type="button"
                onClick={() => setInputMode('upload')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-all ${
                  inputMode === 'upload'
                    ? 'btn-3d-sky'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setInputMode('paste')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-all ${
                  inputMode === 'paste'
                    ? 'btn-3d-violet'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                Paste Data
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300" htmlFor="sdc-format">
                Format:
              </label>
              <select
                id="sdc-format"
                value={formatChoice}
                onChange={(e) => setFormatChoice(e.target.value as InputFormatChoice)}
                className="rounded-lg border border-slate-300 dark:border-[#24324E] bg-white dark:bg-[#0A101D] px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="auto">Auto Detect</option>
                <option value="csv">CSV</option>
                <option value="tsv">TSV</option>
                <option value="json">JSON</option>
              </select>
              <button
                type="button"
                onClick={handleLoadSample}
                className="btn-3d-amber rounded-lg px-3 py-1.5 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
              >
                Load Sample
              </button>
            </div>
          </div>

          {inputMode === 'upload' ? (
            <FileDropzone
              accept=".csv,.json,.tsv,text/csv,application/json,text/tab-separated-values"
              maxSizeMB={MAX_MB}
              files={uploadedFiles}
              onFiles={handleFiles}
              onRemoveFile={() => setUploadedFiles([])}
              label="Drop CSV, JSON, or TSV file here or click to browse"
              hint={`Max ${MAX_MB} MB · 100% client-side cleaning · Your original file stays untouched`}
            />
          ) : (
            <div className="space-y-2.5">
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={7}
                placeholder={'Paste CSV, TSV, or JSON here...\nExample:\nname,email,date\nAli Khan,ALI@EXAMPLE.COM,03/15/2025'}
                className="w-full rounded-xl border border-slate-300 dark:border-[#24324E] bg-slate-50 dark:bg-[#0A101D] p-3 font-mono text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Size: {formatBytes(new Blob([pasteText]).size)} / {MAX_MB} MB
                </span>
                <button
                  type="button"
                  disabled={isProcessing || !pasteText.trim()}
                  onClick={handleParsePaste}
                  className="btn-3d-primary rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 inline mr-1.5" aria-hidden="true" />
                  Analyze &amp; Clean Data
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {notice && !error && <StatusBanner variant="success">{notice}</StatusBanner>}

      {/* Active Workspace */}
      {dataset && issues && (
        <div className="space-y-4">
          {/* Top Bar: File Info + Export / Reset Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/90 dark:bg-[#0A101D] px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              {dataset.format === 'json' ? (
                <FileJson className="w-4 h-4 shrink-0 text-violet-500" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="w-4 h-4 shrink-0 text-cyan-500" aria-hidden="true" />
              )}
              <span className="truncate text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                {dataset.sourceName}
              </span>
              <span className="shrink-0 rounded-md bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-cyan-700 dark:text-cyan-300">
                {dataset.format}
              </span>
              <span className="hidden sm:inline shrink-0 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {formatBytes(dataset.originalBytes)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="btn-3d-amber inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer disabled:opacity-45"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                Undo ({history.length})
              </button>
              <button
                type="button"
                onClick={handleResetOriginal}
                className="btn-3d-rose inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleChangeData}
                className="btn-3d-sky inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Change
              </button>
            </div>
          </div>

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] px-3 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Original Rows</div>
              <div className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                {originalRowCount.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] px-3 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Current Rows</div>
              <div className="text-lg font-extrabold tabular-nums text-cyan-600 dark:text-cyan-400">
                {dataset.rows.length.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] px-3 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Columns</div>
              <div className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                {dataset.columns.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] px-3 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Issues Left</div>
              <div
                className={`text-lg font-extrabold tabular-nums ${
                  issues.totalIssues === 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {issues.totalIssues.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Issues Panel + One-Click Fix Buttons */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {issues.totalIssues === 0 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-500" aria-hidden="true" />
                )}
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {issues.totalIssues === 0 ? 'Dataset looks clean!' : 'Detected Issues & One-Click Fixes'}
                </h2>
              </div>

              <button
                type="button"
                onClick={handleFixAll}
                disabled={issues.totalIssues === 0}
                className="btn-3d-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-extrabold cursor-pointer disabled:opacity-45"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Fix All Safe Issues
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {/* Duplicates */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Copy className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
                    Duplicates
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {issues.duplicateCount} row{issues.duplicateCount === 1 ? '' : 's'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={issues.duplicateCount === 0}
                  onClick={handleRemoveDuplicates}
                  className="btn-3d-rose rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Remove
                </button>
              </div>

              {/* Empty Rows */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Trash2 className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                    Empty Rows
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {issues.emptyRowCount} row{issues.emptyRowCount === 1 ? '' : 's'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={issues.emptyRowCount === 0}
                  onClick={handleDropEmptyRows}
                  className="btn-3d-amber rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Drop
                </button>
              </div>

              {/* Extra Spaces */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Sparkles className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />
                    Extra Spaces
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {issues.extraSpaceCount} cell{issues.extraSpaceCount === 1 ? '' : 's'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={issues.extraSpaceCount === 0}
                  onClick={handleTrimSpaces}
                  className="btn-3d-sky rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Trim
                </button>
              </div>

              {/* Dates */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Calendar className="w-3.5 h-3.5 text-violet-500" aria-hidden="true" />
                    Mixed Dates
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {issues.dateCount} cell{issues.dateCount === 1 ? '' : 's'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={issues.dateCount === 0}
                  onClick={handleStandardizeDates}
                  className="btn-3d-violet rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  YYYY-MM-DD
                </button>
              </div>

              {/* Email Case / Padding */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Mail className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                    Email Format
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {issues.unnormalizedEmailCount} casing · {issues.invalidEmailCount} invalid
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={issues.unnormalizedEmailCount === 0}
                    onClick={handleNormalizeEmails}
                    className="btn-3d-primary rounded-lg px-2 py-1 text-[11px] font-extrabold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  >
                    Fix Case
                  </button>
                  {issues.invalidEmailCount > 0 && (
                    <button
                      type="button"
                      onClick={handleDropInvalidEmails}
                      className="btn-3d-rose rounded-lg px-2 py-1 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                      title="Remove rows with invalid emails"
                    >
                      Drop Bad
                    </button>
                  )}
                </div>
              </div>

              {/* Empty Cells */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Empty Cells</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {issues.emptyCellCount} blank
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="text"
                    value={fillValue}
                    onChange={(e) => setFillValue(e.target.value)}
                    aria-label="Replacement text for empty cells"
                    placeholder="N/A"
                    className="w-14 rounded-lg border border-slate-300 dark:border-[#24324E] bg-white dark:bg-[#0D1424] px-1.5 py-1 text-[11px] font-semibold text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={issues.emptyCellCount === 0}
                    onClick={handleFillEmptyCells}
                    className="btn-3d-sky rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  >
                    Fill
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/35 border border-rose-500/60" /> Duplicate / Invalid Email
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/35 border border-amber-500/60" /> Empty
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-500/35 border border-sky-500/60" /> Extra Spaces
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-violet-500/35 border border-violet-500/60" /> Mixed Date
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="btn-3d-sky inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="btn-3d-violet inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export JSON
              </button>
            </div>
          </div>

          {/* Live Preview Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424]">
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-[#1B263B]">
                  <tr>
                    <th className="px-2.5 py-2 font-extrabold w-12 text-center">#</th>
                    {dataset.columns.map((col) => (
                      <th key={col} className="px-3 py-2 font-extrabold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-[#1B263B]/80">
                  {pageRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={dataset.columns.length + 1}
                        className="px-4 py-8 text-center text-slate-500 dark:text-slate-400"
                      >
                        No rows remaining. Use Undo or Reset to restore your original data.
                      </td>
                    </tr>
                  ) : (
                    pageRows.map(({ row, globalIndex }) => {
                      const isDup = issues.duplicateRowIndices.has(globalIndex);
                      const isEmpty = issues.emptyRowIndices.has(globalIndex);
                      return (
                        <tr
                          key={globalIndex}
                          className={
                            isEmpty
                              ? 'bg-amber-50/70 dark:bg-amber-950/25'
                              : isDup
                              ? 'bg-rose-50/70 dark:bg-rose-950/25'
                              : 'hover:bg-slate-50/80 dark:hover:bg-[#131E34]/60'
                          }
                        >
                          <td className="px-2 py-1.5 text-center font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {globalIndex + 1}
                            {isDup && (
                              <span className="ml-1 inline-block rounded bg-rose-500/20 px-1 text-[9px] font-extrabold text-rose-700 dark:text-rose-300">
                                DUP
                              </span>
                            )}
                            {isEmpty && (
                              <span className="ml-1 inline-block rounded bg-amber-500/20 px-1 text-[9px] font-extrabold text-amber-700 dark:text-amber-300">
                                EMPTY
                              </span>
                            )}
                          </td>
                          {dataset.columns.map((col) => {
                            const val = row[col] ?? '';
                            const cellEmpty = val.trim() === '';
                            const cellSpace = !cellEmpty && hasExtraSpaces(val);
                            const cellDate = !cellEmpty && parseNonCanonicalDate(val) !== null;
                            const emailState = cellEmpty ? 'ok' : classifyEmail(col, val);

                            let cellClass = 'text-slate-800 dark:text-slate-200';
                            if (emailState === 'invalid') {
                              cellClass = 'bg-rose-500/15 text-rose-800 dark:text-rose-200 font-semibold';
                            } else if (cellEmpty && !isEmpty) {
                              cellClass = 'bg-amber-500/15 text-amber-700 dark:text-amber-300 italic';
                            } else if (cellDate) {
                              cellClass = 'bg-violet-500/15 text-violet-800 dark:text-violet-200';
                            } else if (cellSpace || emailState === 'unnormalized') {
                              cellClass = 'bg-sky-500/15 text-sky-800 dark:text-sky-200';
                            }

                            return (
                              <td
                                key={col}
                                className={`px-3 py-1.5 whitespace-pre font-mono text-[11px] max-w-[240px] truncate ${cellClass}`}
                                title={val || '(empty)'}
                              >
                                {cellEmpty ? '(empty)' : val}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {dataset.rows.length > PAGE_SIZE && (
              <div className="flex items-center justify-between gap-2 border-t border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0A101D] px-3 py-2 text-xs">
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  Showing {(page * PAGE_SIZE + 1).toLocaleString()}–
                  {Math.min((page + 1) * PAGE_SIZE, dataset.rows.length).toLocaleString()} of{' '}
                  {dataset.rows.length.toLocaleString()} rows
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="btn-3d-secondary rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="px-1 font-bold tabular-nums text-slate-700 dark:text-slate-200">
                    {page + 1}/{totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="btn-3d-secondary rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SmartDataCleaner() {
  const tool = getToolBySlug('smart-data-cleaner');

  useEffect(() => {
    if (!tool) return;
    applySeo({
      title: tool.metaTitle,
      description: tool.metaDescription,
      canonicalPath: '/tools/smart-data-cleaner',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: tool.name,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        description: tool.metaDescription,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    });
  }, [tool]);

  if (!tool) return <NotFoundPage />;

  return (
    <ToolPageShell tool={tool}>
      <SmartDataCleanerWorkspace />
    </ToolPageShell>
  );
}

export default SmartDataCleaner;
