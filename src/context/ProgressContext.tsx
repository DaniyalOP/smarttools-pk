import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export interface ActiveProgress {
  label: string;
  percent: number;
  done?: boolean;
}

interface ProgressContextValue {
  progress: ActiveProgress | null;
  setTaskProgress: (label: string, percent: number) => void;
  completeTaskProgress: (label?: string) => void;
  clearTaskProgress: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<ActiveProgress | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const setTaskProgress = useCallback((label: string, percent: number) => {
    clearTimer();
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    setProgress({ label, percent: clamped, done: false });
  }, []);

  const completeTaskProgress = useCallback((label = 'Completed!') => {
    clearTimer();
    setProgress({ label, percent: 100, done: true });
    timerRef.current = window.setTimeout(() => {
      setProgress(null);
      timerRef.current = null;
    }, 3000);
  }, []);

  const clearTaskProgress = useCallback(() => {
    clearTimer();
    setProgress(null);
  }, []);

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      setTaskProgress,
      completeTaskProgress,
      clearTaskProgress,
    }),
    [progress, setTaskProgress, completeTaskProgress, clearTaskProgress],
  );

  return (
    <ProgressContext.Provider value={value}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used within a ProgressProvider');
  }
  return ctx;
}
