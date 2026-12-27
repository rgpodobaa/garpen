import { Check, RotateCcw } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 6rem)' }}
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
    >
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl shadow-slate-900/25 dark:border dark:border-slate-700 dark:bg-slate-800"
      >
        {!toast.onAction && (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check className="h-3.5 w-3.5" />
          </span>
        )}
        <span className="flex-1">{toast.text}</span>
        {toast.onAction && toast.actionLabel && (
          <button
            type="button"
            onClick={toast.onAction}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-400 active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
