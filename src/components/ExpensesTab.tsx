import { Receipt, Users } from 'lucide-react';
import { formatMoney } from '../domain/money';
import { describeExpenseParticipants } from '../domain/subgroups';
import type { Expense, Plan } from '../domain/types';

interface ExpensesTabProps {
  plan: Plan;
  onEditExpense: (expense: Expense) => void;
  onAddFirstExpense: () => void;
}

export function ExpensesTab({
  plan,
  onEditExpense,
  onAddFirstExpense,
}: ExpensesTabProps) {
  const nameById = new Map(plan.participants.map((p) => [p.id, p.name]));

  if (plan.expenses.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
          <Receipt className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
          Todavía no cargaron gastos
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Tocá <strong>+ Agregar gasto</strong> para empezar.
        </p>
        <button
          type="button"
          onClick={onAddFirstExpense}
          className="mt-4 inline-flex items-center justify-center rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-500 active:scale-95"
        >
          Cargar primer gasto
        </button>
      </div>
    );
  }

  const orderedExpenses = [...plan.expenses].reverse();

  return (
    <div className="space-y-2.5">
      {orderedExpenses.map((expense) => {
        const payersLabel =
          expense.payers.length === 1
            ? `Pagó ${nameById.get(expense.payers[0].participantId) ?? '¿?'}`
            : `Pagaron ${expense.payers.length} personas`;

        const splitInfo =
          expense.splitMode === 'exact'
            ? {
                shortLabel: 'Exactos',
                detail: `${expense.exactShares?.length ?? 0} personas`,
              }
            : describeExpenseParticipants(expense.participantIds, plan.participants);

        return (
          <button
            key={expense.id}
            type="button"
            onClick={() => onEditExpense(expense)}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition hover:border-emerald-300 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-emerald-500/40"
          >
            <div className="min-w-0">
              <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {expense.title}
              </h4>
              <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {payersLabel}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    splitInfo.shortLabel.startsWith('Todos')
                      ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  }`}
                >
                  <Users className="h-3 w-3" />
                  {splitInfo.shortLabel}
                </span>
                {splitInfo.detail && (
                  <span className="truncate text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    {splitInfo.detail}
                  </span>
                )}
              </div>
            </div>
            <span className="tabular-nums shrink-0 text-base font-extrabold text-slate-900 dark:text-white">
              {formatMoney(expense.amountCents, plan.currencySymbol)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
