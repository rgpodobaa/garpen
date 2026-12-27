import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Sparkles, Trash2, Users, X } from 'lucide-react';
import {
  formatCentsForInput,
  formatMoney,
  parseMoneyExpression,
  parseMoneyOrZero,
} from '../domain/money';
import { extractRecentSubgroups } from '../domain/subgroups';
import type { Expense, Plan, SplitMode } from '../domain/types';
import type { SaveExpenseInput } from '../store/useGarpenStore';

interface ExpenseFormModalProps {
  open: boolean;
  plan: Plan;
  expenseToEdit?: Expense | null;
  onClose: () => void;
  onSave: (input: SaveExpenseInput) => void;
  onDelete?: (expenseId: string) => void;
}

export function ExpenseFormModal({
  open,
  plan,
  expenseToEdit,
  onClose,
  onSave,
  onDelete,
}: ExpenseFormModalProps) {
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const [amountInput, setAmountInput] = useState('');
  const [title, setTitle] = useState('');
  const [multiPayer, setMultiPayer] = useState(false);
  const [singlePayerId, setSinglePayerId] = useState('');
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>({});
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const subgroups = useMemo(() => extractRecentSubgroups(plan), [plan]);

  useEffect(() => {
    if (!open) return;

    const allIds = plan.participants.map((p) => p.id);
    const lastExpense = plan.expenses[plan.expenses.length - 1];
    const defaultPayerId =
      lastExpense?.payers[0]?.participantId &&
      allIds.includes(lastExpense.payers[0].participantId)
        ? lastExpense.payers[0].participantId
        : (allIds[0] ?? '');

    if (expenseToEdit) {
      setAmountInput(formatCentsForInput(expenseToEdit.amountCents));
      setTitle(expenseToEdit.title);
      const isMulti = expenseToEdit.payers.length > 1;
      setMultiPayer(isMulti);
      setSinglePayerId(expenseToEdit.payers[0]?.participantId ?? defaultPayerId);

      const pMap: Record<string, string> = {};
      for (const py of expenseToEdit.payers) {
        pMap[py.participantId] = formatCentsForInput(py.amountCents);
      }
      setPayerAmounts(pMap);

      setSplitMode(expenseToEdit.splitMode);
      setSelectedIds(
        expenseToEdit.participantIds.filter((id) => allIds.includes(id)),
      );

      const eMap: Record<string, string> = {};
      for (const s of expenseToEdit.exactShares ?? []) {
        eMap[s.participantId] = formatCentsForInput(s.amountCents);
      }
      setExactAmounts(eMap);
    } else {
      setAmountInput('');
      setTitle('');
      setMultiPayer(false);
      setSinglePayerId(defaultPayerId);
      setPayerAmounts({});
      setSplitMode('equal');
      setSelectedIds(allIds);
      setExactAmounts({});
    }
    setError(null);

    const timer = window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open, expenseToEdit, plan.participants, plan.expenses]);

  if (!open) return null;

  const parsedTotalCents = parseMoneyExpression(amountInput);
  const hasPlusExpression = amountInput.includes('+');

  const allIds = plan.participants.map((p) => p.id);
  const selectedKey = [...new Set(selectedIds)].sort().join('|');
  const fullKey = [...allIds].sort().join('|');
  const isAllSelected = selectedKey === fullKey && allIds.length > 0;

  const payerSumResult = (() => {
    let total = 0;
    for (const p of plan.participants) {
      const val = parseMoneyOrZero(payerAmounts[p.id] ?? '');
      if (val === null) return { valid: false, total: 0 };
      total += val;
    }
    return { valid: true, total };
  })();

  const exactSumResult = (() => {
    let total = 0;
    for (const p of plan.participants) {
      const val = parseMoneyOrZero(exactAmounts[p.id] ?? '');
      if (val === null) return { valid: false, total: 0 };
      total += val;
    }
    return { valid: true, total };
  })();

  const toggleParticipant = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
    setError(null);
  };

  const handleAppendPlus = () => {
    setAmountInput((prev) => {
      const trimmed = prev.trim();
      if (!trimmed || trimmed.endsWith('+')) return prev;
      return `${trimmed}+`;
    });
    amountInputRef.current?.focus();
  };

  const handleDistributeRemainder = () => {
    if (!parsedTotalCents || !exactSumResult.valid) return;
    const remainder = parsedTotalCents - exactSumResult.total;
    if (remainder <= 0) return;

    const emptyParticipants = plan.participants.filter(
      (p) => !exactAmounts[p.id]?.trim(),
    );
    const targets = emptyParticipants.length > 0 ? emptyParticipants : plan.participants;
    const base = Math.floor(remainder / targets.length);
    const extra = remainder % targets.length;

    const next = { ...exactAmounts };
    targets.forEach((p, idx) => {
      const current = parseMoneyOrZero(next[p.id] ?? '') ?? 0;
      const added = base + (idx < extra ? 1 : 0);
      next[p.id] = formatCentsForInput(current + added);
    });
    setExactAmounts(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!parsedTotalCents) {
      setError('Ingresá un monto válido mayor a cero.');
      amountInputRef.current?.focus();
      return;
    }

    let payers: Expense['payers'];
    if (multiPayer) {
      if (!payerSumResult.valid) {
        setError('Revisá los montos de quienes pagaron.');
        return;
      }
      if (payerSumResult.total !== parsedTotalCents) {
        const diff = parsedTotalCents - payerSumResult.total;
        setError(
          diff > 0
            ? `Faltan asignar ${formatMoney(diff, plan.currencySymbol)} en quién pagó.`
            : `Lo pagado excede por ${formatMoney(-diff, plan.currencySymbol)}.`,
        );
        return;
      }
      payers = plan.participants
        .map((p) => ({
          participantId: p.id,
          amountCents: parseMoneyOrZero(payerAmounts[p.id] ?? '') ?? 0,
        }))
        .filter((x) => x.amountCents > 0);
    } else {
      if (!singlePayerId) {
        setError('Elegí quién pagó el gasto.');
        return;
      }
      payers = [{ participantId: singlePayerId, amountCents: parsedTotalCents }];
    }

    if (splitMode === 'equal') {
      const cleanSelected = selectedIds.filter((id) => allIds.includes(id));
      if (cleanSelected.length === 0) {
        setError('Elegí al menos 1 persona para dividir el gasto.');
        return;
      }
      onSave({
        title,
        amountCents: parsedTotalCents,
        payers,
        splitMode: 'equal',
        participantIds: cleanSelected,
      });
    } else {
      if (!exactSumResult.valid) {
        setError('Revisá los montos exactos ingresados.');
        return;
      }
      if (exactSumResult.total !== parsedTotalCents) {
        const diff = parsedTotalCents - exactSumResult.total;
        setError(
          diff > 0
            ? `Faltan repartir ${formatMoney(diff, plan.currencySymbol)}.`
            : `La suma excede por ${formatMoney(-diff, plan.currencySymbol)}.`,
        );
        return;
      }
      const exactShares = plan.participants
        .map((p) => ({
          participantId: p.id,
          amountCents: parseMoneyOrZero(exactAmounts[p.id] ?? '') ?? 0,
        }))
        .filter((s) => s.amountCents > 0);

      onSave({
        title,
        amountCents: parsedTotalCents,
        payers,
        splitMode: 'exact',
        participantIds: exactShares.map((s) => s.participantId),
        exactShares,
      });
    }
  };

  const perPersonCents =
    splitMode === 'equal' && parsedTotalCents && selectedIds.length > 0
      ? Math.round(parsedTotalCents / selectedIds.length)
      : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl dark:bg-slate-900"
      >
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-slate-800">
          <h2
            id="expense-modal-title"
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
          >
            {expenseToEdit ? 'Editar gasto' : 'Nuevo gasto'}
          </h2>
          <div className="flex items-center gap-1">
            {expenseToEdit && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(expenseToEdit.id);
                  onClose();
                }}
                aria-label="Eliminar gasto"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="h-4.5 w-4.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {/* 1. Big amount input + compact + button */}
            <div>
              <label
                htmlFor="expense-amount"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Monto
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl font-extrabold text-slate-400">
                    {plan.currencySymbol}
                  </span>
                  <input
                    ref={amountInputRef}
                    id="expense-amount"
                    type="text"
                    inputMode="decimal"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setError(null);
                    }}
                    placeholder="0"
                    className="tabular-nums w-full rounded-2xl border-2 border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 text-3xl font-extrabold text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:placeholder:text-slate-600 dark:focus:bg-slate-800"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAppendPlus}
                  title="Sumar otro ticket (ej: 4500+1800)"
                  aria-label="Agregar signo más para sumar"
                  className="flex h-16 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-slate-700 transition hover:bg-slate-200 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Plus className="h-6 w-6" />
                </button>
              </div>
              {hasPlusExpression && parsedTotalCents && (
                <p className="tabular-nums mt-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  = {formatMoney(parsedTotalCents, plan.currencySymbol)}
                </p>
              )}
            </div>

            {/* 2. Clean concept input */}
            <div>
              <label
                htmlFor="expense-title"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Concepto <span className="font-normal normal-case text-slate-400">(opcional)</span>
              </label>
              <input
                id="expense-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Cancha, Cena, Hielo..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base font-semibold text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
              />
            </div>

            {/* 3. Compact single-row "Who paid" */}
            <div>
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="expense-payer-select"
                  className="shrink-0 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Pagó
                </label>

                {!multiPayer ? (
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <div className="relative min-w-0 flex-1">
                      <select
                        id="expense-payer-select"
                        value={singlePayerId}
                        onChange={(e) => {
                          setSinglePayerId(e.target.value);
                          setError(null);
                        }}
                        className="h-11 w-full appearance-none rounded-2xl border border-slate-200 bg-slate-50 pl-4 pr-9 text-base font-bold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white"
                      >
                        {plan.participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setMultiPayer(true);
                        if (parsedTotalCents && Object.keys(payerAmounts).length === 0 && singlePayerId) {
                          setPayerAmounts({ [singlePayerId]: formatCentsForInput(parsedTotalCents) });
                        }
                        setError(null);
                      }}
                      className="shrink-0 text-xs font-bold text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      Entre varios
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMultiPayer(false);
                      setError(null);
                    }}
                    className="text-xs font-bold text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    Pagó 1 sola persona
                  </button>
                )}
              </div>

              {multiPayer && (
                <div className="mt-2.5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/40">
                  {plan.participants.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3">
                      <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {p.name}
                      </span>
                      <div className="relative w-36 shrink-0">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                          {plan.currencySymbol}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={payerAmounts[p.id] ?? ''}
                          onChange={(e) => {
                            setPayerAmounts((prev) => ({ ...prev, [p.id]: e.target.value }));
                            setError(null);
                          }}
                          placeholder="0"
                          className="tabular-nums w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-right text-base font-bold text-slate-900 outline-none focus:border-emerald-500 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  ))}
                  {parsedTotalCents && payerSumResult.valid && (
                    <div
                      className={`tabular-nums flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold ${
                        payerSumResult.total === parsedTotalCents
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      <span>Asignado: {formatMoney(payerSumResult.total, plan.currencySymbol)}</span>
                      <span>
                        {payerSumResult.total === parsedTotalCents
                          ? 'Completo ✓'
                          : payerSumResult.total < parsedTotalCents
                            ? `Faltan ${formatMoney(parsedTotalCents - payerSumResult.total, plan.currencySymbol)}`
                            : `Sobra ${formatMoney(payerSumResult.total - parsedTotalCents, plan.currencySymbol)}`}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 4. Single people chips grid for split + automatic subgroups */}
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  ¿Entre quiénes?
                </span>
                <div className="flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSplitMode('equal');
                      setError(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      splitMode === 'equal'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Partes iguales
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSplitMode('exact');
                      setError(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      splitMode === 'exact'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Exactos
                  </button>
                </div>
              </div>

              {splitMode === 'equal' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedIds(allIds)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition active:scale-95 ${
                        isAllSelected
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Todos ({allIds.length})
                    </button>

                    {subgroups.map((group) => {
                      const active = selectedKey === group.key;
                      return (
                        <button
                          key={group.key}
                          type="button"
                          onClick={() => setSelectedIds(group.participantIds)}
                          title={group.detail}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition active:scale-95 ${
                            active
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                              : 'border-emerald-200/80 bg-emerald-50/40 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                          }`}
                        >
                          {group.isLastUsed && <Sparkles className="h-3 w-3" />}
                          <span>{group.label}</span>
                        </button>
                      );
                    })}

                    {allIds.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                      >
                        Ninguno
                      </button>
                    )}
                  </div>

                  {!isAllSelected && selectedIds.length > 0 && (() => {
                    const matched = subgroups.find((g) => g.key === selectedKey);
                    if (!matched) return null;
                    return (
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        {matched.detail}
                      </p>
                    );
                  })()}

                  <div className="flex flex-wrap gap-2">
                    {plan.participants.map((p) => {
                      const active = selectedIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleParticipant(p.id)}
                          className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-sm font-semibold transition active:scale-95 ${
                            active
                              ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                              : 'border-slate-200 bg-slate-50 text-slate-400 line-through decoration-slate-300 hover:text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-500'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                          <span>{p.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="tabular-nums flex items-center justify-between rounded-2xl bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <span>
                      {selectedIds.length === 0
                        ? 'Ninguna persona seleccionada'
                        : `Dividido entre ${selectedIds.length} ${selectedIds.length === 1 ? 'persona' : 'personas'}`}
                    </span>
                    {perPersonCents !== null && (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {formatMoney(perPersonCents, plan.currencySymbol)} c/u
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/40">
                  {plan.participants.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3">
                      <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {p.name}
                      </span>
                      <div className="relative w-36 shrink-0">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                          {plan.currencySymbol}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={exactAmounts[p.id] ?? ''}
                          onChange={(e) => {
                            setExactAmounts((prev) => ({ ...prev, [p.id]: e.target.value }));
                            setError(null);
                          }}
                          placeholder="0"
                          className="tabular-nums w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-right text-base font-bold text-slate-900 outline-none focus:border-emerald-500 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  ))}
                  {parsedTotalCents && exactSumResult.valid && (
                    <div
                      className={`tabular-nums flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
                        exactSumResult.total === parsedTotalCents
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      <span>
                        {exactSumResult.total === parsedTotalCents
                          ? 'Listo ✓'
                          : exactSumResult.total < parsedTotalCents
                            ? `Faltan ${formatMoney(parsedTotalCents - exactSumResult.total, plan.currencySymbol)}`
                            : `Excede ${formatMoney(exactSumResult.total - parsedTotalCents, plan.currencySymbol)}`}
                      </span>
                      {exactSumResult.total < parsedTotalCents && (
                        <button
                          type="button"
                          onClick={handleDistributeRemainder}
                          className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-500"
                        >
                          Repartir resto
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                {error}
              </p>
            )}
          </div>

          <div className="safe-bottom border-t border-slate-100 bg-white px-5 pt-3 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="submit"
              className="flex h-13 w-full items-center justify-center rounded-2xl bg-emerald-600 text-base font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 active:scale-[0.98]"
            >
              {expenseToEdit ? 'Guardar cambios' : 'Guardar gasto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
