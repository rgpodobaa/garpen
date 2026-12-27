import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Landmark,
  Link2,
  Pencil,
  Share2,
  X,
} from 'lucide-react';
import { calculatePlanBalances, simplifyDebts } from '../domain/calculator';
import { formatMoney } from '../domain/money';
import { buildShareUrl } from '../domain/shareCodec';
import type { Plan } from '../domain/types';
import { useGarpenStore } from '../store/useGarpenStore';
import { copyToClipboard } from '../utils/clipboard';

interface SettlementTabProps {
  plan: Plan;
  roundToInteger: boolean;
  onToggleRound: () => void;
  onOpenShareSheet: () => void;
  onOpenPreview: () => void;
  onNotify: (text: string) => void;
}

export function SettlementTab({
  plan,
  roundToInteger,
  onToggleRound,
  onOpenShareSheet,
  onOpenPreview,
  onNotify,
}: SettlementTabProps) {
  const updateParticipant = useGarpenStore((s) => s.updateParticipant);
  const [editingReceiverId, setEditingReceiverId] = useState<string | null>(null);
  const [aliasDraft, setAliasDraft] = useState('');

  const balances = calculatePlanBalances(plan);
  const transfers = simplifyDebts(balances);
  const byId = new Map(plan.participants.map((p) => [p.id, p]));

  const hasFractionalCents = transfers.some((t) => t.amountCents % 100 !== 0);
  const effectiveRound = hasFractionalCents ? roundToInteger : false;

  const uniqueReceivers = [...new Set(transfers.map((t) => t.toId))]
    .map((id) => byId.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const handleCopyAlias = async (info: string, name: string) => {
    const ok = await copyToClipboard(info);
    if (ok) onNotify(`Alias de ${name} copiado`);
  };

  const handleCopyLink = async () => {
    const url = buildShareUrl(plan);
    const ok = await copyToClipboard(url);
    if (ok) onNotify('Link de solo lectura copiado');
  };

  const handleSaveAlias = (receiverId: string) => {
    updateParticipant(plan.id, receiverId, { paymentInfo: aliasDraft });
    setEditingReceiverId(null);
    setAliasDraft('');
    onNotify('Alias guardado');
  };

  return (
    <div className="space-y-4">
      {plan.expenses.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Cargá al menos un gasto para ver cómo quedan las cuentas.
          </p>
        </div>
      ) : transfers.length === 0 ? (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-7 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          <h3 className="mt-2 text-lg font-extrabold text-emerald-900 dark:text-emerald-200">
            ¡Están todos a mano!
          </h3>
          <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-300/80">
            No hace falta hacer ninguna transferencia.
          </p>
        </div>
      ) : (
        <>
          {/* Unique creditor payment aliases block (entered/copied once per person) */}
          {uniqueReceivers.length > 0 && (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Landmark className="h-3.5 w-3.5" />
                Datos para transferir
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {uniqueReceivers.map((receiver) => {
                  const isEditing = editingReceiverId === receiver.id;
                  return (
                    <div
                      key={receiver.id}
                      className="flex min-h-11 items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                    >
                      {isEditing ? (
                        <div className="flex flex-1 items-center gap-1.5">
                          <span className="shrink-0 text-xs font-bold text-slate-700 dark:text-slate-200">
                            {receiver.name}:
                          </span>
                          <input
                            type="text"
                            value={aliasDraft}
                            onChange={(e) => setAliasDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveAlias(receiver.id);
                              }
                              if (e.key === 'Escape') setEditingReceiverId(null);
                            }}
                            placeholder="Alias, CBU o CVU"
                            autoFocus
                            className="min-w-0 flex-1 rounded-xl border border-emerald-400 bg-slate-50 px-3 py-1.5 text-base font-semibold text-slate-900 outline-none sm:text-xs dark:bg-slate-800 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveAlias(receiver.id)}
                            aria-label="Guardar alias"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingReceiverId(null)}
                            aria-label="Cancelar"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0 flex-1">
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {receiver.name}
                            </span>
                            {receiver.paymentInfo && (
                              <span className="ml-2 font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
                                {receiver.paymentInfo}
                              </span>
                            )}
                          </div>

                          {receiver.paymentInfo ? (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReceiverId(receiver.id);
                                  setAliasDraft(receiver.paymentInfo ?? '');
                                }}
                                aria-label={`Editar alias de ${receiver.name}`}
                                className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyAlias(receiver.paymentInfo!, receiver.name)
                                }
                                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200 active:scale-95 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                <Copy className="h-3 w-3" />
                                Copiar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReceiverId(receiver.id);
                                setAliasDraft('');
                              }}
                              className="shrink-0 text-xs font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                            >
                              + Agregar alias
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Header row for transfers (round switch only shown when cents exist) */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {transfers.length}{' '}
              {transfers.length === 1
                ? 'transferencia mínima'
                : 'transferencias mínimas'}
            </span>
            {hasFractionalCents && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>Redondear</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={roundToInteger}
                  onClick={onToggleRound}
                  className={`relative h-5 w-9 rounded-full transition ${
                    roundToInteger ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      roundToInteger ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </label>
            )}
          </div>

          {/* Clean single-row transfer cards */}
          <div className="space-y-2">
            {transfers.map((transfer, idx) => {
              const from = byId.get(transfer.fromId);
              const to = byId.get(transfer.toId);
              return (
                <div
                  key={`${transfer.fromId}-${transfer.toId}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
                >
                  <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <span className="truncate">{from?.name ?? '¿?'}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="truncate">{to?.name ?? '¿?'}</span>
                  </div>
                  <span className="tabular-nums shrink-0 rounded-xl bg-emerald-50 px-3 py-1 text-base font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {formatMoney(transfer.amountCents, plan.currencySymbol, {
                      roundToInteger: effectiveRound,
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Clean Share Actions */}
      <div className="space-y-2.5 pt-2">
        <button
          type="button"
          onClick={onOpenShareSheet}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 active:scale-[0.98]"
        >
          <Share2 className="h-5 w-5" />
          Compartir por WhatsApp
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Link2 className="h-4 w-4" />
          Copiar link
        </button>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onOpenPreview}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <Eye className="h-3.5 w-3.5" />
            Vista previa de invitado
          </button>
        </div>
      </div>
    </div>
  );
}
