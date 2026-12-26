import { useMemo, useState } from 'react';
import { Copy, ExternalLink, X } from 'lucide-react';
import { buildShareUrl } from '../domain/shareCodec';
import { buildWhatsAppSummary } from '../domain/whatsapp';
import type { Plan } from '../domain/types';
import { copyToClipboard } from '../utils/clipboard';

interface ShareSheetModalProps {
  open: boolean;
  plan: Plan;
  initialRoundToInteger: boolean;
  onClose: () => void;
  onNotify: (text: string) => void;
}

export function ShareSheetModal({
  open,
  plan,
  initialRoundToInteger,
  onClose,
  onNotify,
}: ShareSheetModalProps) {
  const [includeExpenses, setIncludeExpenses] = useState(true);

  const shareUrl = useMemo(() => (open ? buildShareUrl(plan) : ''), [open, plan]);

  const message = useMemo(() => {
    if (!open) return '';
    return buildWhatsAppSummary(plan, {
      includeExpenses,
      includeShareUrl: true,
      shareUrl,
      roundToInteger: initialRoundToInteger,
    });
  }, [open, plan, includeExpenses, shareUrl, initialRoundToInteger]);

  if (!open) return null;

  const handleCopyText = async () => {
    const ok = await copyToClipboard(message);
    if (ok) onNotify('Resumen copiado para WhatsApp');
  };

  const handleOpenWhatsApp = () => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-sheet-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl dark:bg-slate-900"
      >
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <h2
            id="share-sheet-title"
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
          >
            Compartir resumen
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <button
            type="button"
            onClick={() => setIncludeExpenses((v) => !v)}
            className={`rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
              includeExpenses
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {includeExpenses ? '✓ ' : ''}Incluir detalle de gastos
          </button>

          <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-2xl border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100">
            {message}
          </pre>
        </div>

        <div className="safe-bottom space-y-2 border-t border-slate-100 bg-white px-5 pt-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={handleOpenWhatsApp}
            className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 active:scale-[0.98]"
          >
            <ExternalLink className="h-4.5 w-4.5" />
            Abrir en WhatsApp
          </button>

          <button
            type="button"
            onClick={handleCopyText}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 text-sm font-bold text-slate-800 hover:bg-slate-200 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Copy className="h-4 w-4" />
            Copiar texto
          </button>
        </div>
      </div>
    </div>
  );
}
