import { useState } from 'react';
import { Check, Landmark, Pencil, Plus, Trash2, X } from 'lucide-react';
import { calculatePlanBalances } from '../domain/calculator';
import { formatMoney } from '../domain/money';
import type { Plan } from '../domain/types';
import { useGarpenStore } from '../store/useGarpenStore';

interface PeopleTabProps {
  plan: Plan;
  onNotify: (text: string) => void;
}

export function PeopleTab({ plan, onNotify }: PeopleTabProps) {
  const addParticipant = useGarpenStore((s) => s.addParticipant);
  const updateParticipant = useGarpenStore((s) => s.updateParticipant);
  const removeParticipant = useGarpenStore((s) => s.removeParticipant);

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftAlias, setDraftAlias] = useState('');
  const [error, setError] = useState<string | null>(null);

  const balances = calculatePlanBalances(plan);
  const balanceById = new Map(balances.map((b) => [b.participantId, b]));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const added = addParticipant(plan.id, newName);
    if (!added) {
      setError('Ya existe una persona con ese nombre.');
      return;
    }
    setNewName('');
    setError(null);
    onNotify(`Se sumó ${added.name}`);
  };

  const handleSaveAlias = (participantId: string) => {
    updateParticipant(plan.id, participantId, { paymentInfo: draftAlias });
    setEditingId(null);
    setDraftAlias('');
    onNotify('Alias guardado');
  };

  return (
    <div className="space-y-4">
      {/* Add late joiner */}
      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => {
            setNewName(e.target.value);
            setError(null);
          }}
          placeholder="Sumar otra persona..."
          className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-base font-medium text-slate-900 outline-none focus:border-emerald-500 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <button
          type="submit"
          aria-label="Sumar persona"
          className="flex h-11 items-center gap-1.5 rounded-2xl bg-slate-900 px-4 text-sm font-bold text-white transition hover:bg-slate-800 active:scale-95 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          Sumar
        </button>
      </form>

      {error && (
        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>
      )}

      {/* Participant balance cards */}
      <div className="space-y-2.5">
        {plan.participants.map((p) => {
          const b = balanceById.get(p.id);
          const paid = b?.paidCents ?? 0;
          const owed = b?.owedCents ?? 0;
          const net = b?.netCents ?? 0;
          const count = b?.expenseCount ?? 0;
          const isEditingAlias = editingId === p.id;

          return (
            <div
              key={p.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {p.name}
                    </h4>
                    <span className="text-[11px] font-medium text-slate-400">
                      {count} de {plan.expenses.length} gastos
                    </span>
                  </div>
                  <div className="tabular-nums mt-1 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>Pagó {formatMoney(paid, plan.currencySymbol)}</span>
                    <span>Le toca {formatMoney(owed, plan.currencySymbol)}</span>
                  </div>
                </div>

                <span
                  className={`tabular-nums shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                    net > 0
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                      : net < 0
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {net === 0
                    ? 'A mano'
                    : formatMoney(net, plan.currencySymbol, { signed: true })}
                </span>
              </div>

              {/* Alias / CBU / CVU row */}
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                {isEditingAlias ? (
                  <div className="flex flex-1 items-center gap-1.5">
                    <input
                      type="text"
                      value={draftAlias}
                      onChange={(e) => setDraftAlias(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveAlias(p.id);
                        }
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      placeholder="Alias, CBU o CVU"
                      autoFocus
                      className="min-w-0 flex-1 rounded-xl border border-emerald-400 bg-slate-50 px-3 py-1.5 text-base font-semibold text-slate-900 outline-none sm:text-xs dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveAlias(p.id)}
                      aria-label="Guardar alias"
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancelar"
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(p.id);
                        setDraftAlias(p.paymentInfo ?? '');
                      }}
                      className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-300"
                    >
                      <Landmark className="h-3.5 w-3.5 shrink-0" />
                      {p.paymentInfo ? (
                        <span className="truncate font-mono text-slate-700 dark:text-slate-200">
                          {p.paymentInfo}
                        </span>
                      ) : (
                        <span>+ Agregar alias / CBU</span>
                      )}
                      {p.paymentInfo && <Pencil className="h-3 w-3 shrink-0 opacity-60" />}
                    </button>

                    {count === 0 && paid === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = removeParticipant(plan.id, p.id);
                          if (!res.ok && res.reason) {
                            setError(res.reason);
                          }
                        }}
                        aria-label={`Quitar a ${p.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
