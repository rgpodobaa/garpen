import { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Pencil,
  Plus,
  Receipt,
  Users,
} from 'lucide-react';
import { getPlanTotalCents } from '../domain/calculator';
import { formatMoney } from '../domain/money';
import type { Expense, Plan } from '../domain/types';
import { useGarpenStore } from '../store/useGarpenStore';
import { formatReadableDate } from '../utils/date';
import { ExpenseFormModal } from '../components/ExpenseFormModal';
import { ExpensesTab } from '../components/ExpensesTab';
import { Header } from '../components/Header';
import { PeopleTab } from '../components/PeopleTab';
import { SettlementTab } from '../components/SettlementTab';
import { ShareSheetModal } from '../components/ShareSheetModal';

type PlanTab = 'expenses' | 'people' | 'settlement';

interface PlanPageProps {
  plan: Plan;
  onBack: () => void;
  onOpenPreview: () => void;
  onNotify: (text: string) => void;
  onExpenseDeleted: (expenseTitle: string) => void;
}

export function PlanPage({
  plan,
  onBack,
  onOpenPreview,
  onNotify,
  onExpenseDeleted,
}: PlanPageProps) {
  const updatePlan = useGarpenStore((s) => s.updatePlan);
  const addExpense = useGarpenStore((s) => s.addExpense);
  const updateExpense = useGarpenStore((s) => s.updateExpense);
  const deleteExpense = useGarpenStore((s) => s.deleteExpense);

  const [tab, setTab] = useState<PlanTab>('expenses');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [roundToInteger, setRoundToInteger] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(plan.name);

  const totalCents = getPlanTotalCents(plan);

  const openNewExpense = () => {
    setEditingExpense(null);
    setExpenseModalOpen(true);
  };

  const openEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseModalOpen(true);
  };

  const handleDeleteExpense = (expenseId: string) => {
    const target = plan.expenses.find((e) => e.id === expenseId);
    deleteExpense(plan.id, expenseId);
    onExpenseDeleted(target?.title ?? 'Gasto');
  };

  const handleSaveName = () => {
    if (draftName.trim()) {
      updatePlan(plan.id, { name: draftName.trim() });
    }
    setEditingName(false);
  };

  return (
    <div className="min-h-dvh bg-slate-50 pb-32 dark:bg-[#0B1117]">
      <Header onBack={onBack} backLabel="Planes" />

      <main className="mx-auto max-w-lg px-4 pt-4">
        {/* Plan header summary with single prominent total */}
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
            {plan.emoji}
          </div>
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                    if (e.key === 'Escape') setEditingName(false);
                  }}
                  autoFocus
                  className="min-w-0 flex-1 rounded-xl border border-emerald-500 bg-white px-2.5 py-1 text-base font-extrabold text-slate-900 outline-none dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white"
                >
                  <Check className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftName(plan.name);
                  setEditingName(true);
                }}
                className="group flex max-w-full items-center gap-1.5 text-left"
              >
                <h1 className="truncate text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {plan.name}
                </h1>
                <Pencil className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70 transition group-hover:text-emerald-600" />
              </button>
            )}
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {formatReadableDate(plan.date)} · {plan.participants.length} personas
            </p>
          </div>
          <div className="shrink-0 text-right">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total
            </span>
            <span className="tabular-nums text-lg font-extrabold text-slate-900 dark:text-white">
              {formatMoney(totalCents, plan.currencySymbol)}
            </span>
          </div>
        </div>

        {/* Fixed 3-tab navigation */}
        <div
          role="tablist"
          aria-label="Secciones del plan"
          className="mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/70 p-1 dark:bg-slate-800/80"
        >
          {[
            { id: 'expenses' as const, label: 'Gastos', icon: Receipt, badge: plan.expenses.length },
            { id: 'people' as const, label: 'Personas', icon: Users, badge: plan.participants.length },
            { id: 'settlement' as const, label: 'Liquidación', icon: ArrowLeftRight },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`flex h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                  active
                    ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      active
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-slate-300/70 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active tab content */}
        {tab === 'expenses' && (
          <ExpensesTab
            plan={plan}
            onEditExpense={openEditExpense}
            onAddFirstExpense={openNewExpense}
          />
        )}

        {tab === 'people' && <PeopleTab plan={plan} onNotify={onNotify} />}

        {tab === 'settlement' && (
          <SettlementTab
            plan={plan}
            roundToInteger={roundToInteger}
            onToggleRound={() => setRoundToInteger((v) => !v)}
            onOpenShareSheet={() => setShareOpen(true)}
            onOpenPreview={onOpenPreview}
            onNotify={onNotify}
          />
        )}
      </main>

      {/* Thumb-zone CTA for adding expenses */}
      {tab !== 'settlement' && (
        <div className="safe-bottom-fab pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center bg-gradient-to-t from-slate-50 via-slate-50/90 to-transparent px-4 pt-4 dark:from-[#0B1117] dark:via-[#0B1117]/90">
          <button
            type="button"
            onClick={openNewExpense}
            className="pointer-events-auto flex h-14 w-full max-w-lg items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-extrabold text-white shadow-xl shadow-emerald-600/30 transition hover:bg-emerald-500 active:scale-[0.98]"
          >
            <Plus className="h-5 w-5" />
            Agregar gasto
          </button>
        </div>
      )}

      <ExpenseFormModal
        open={expenseModalOpen}
        plan={plan}
        expenseToEdit={editingExpense}
        onClose={() => setExpenseModalOpen(false)}
        onDelete={handleDeleteExpense}
        onSave={(input) => {
          if (editingExpense) {
            updateExpense(plan.id, editingExpense.id, input);
            setExpenseModalOpen(false);
            onNotify('Gasto actualizado');
          } else {
            addExpense(plan.id, input);
            setExpenseModalOpen(false);
            onNotify('Gasto agregado');
          }
        }}
      />

      <ShareSheetModal
        open={shareOpen}
        plan={plan}
        initialRoundToInteger={roundToInteger}
        onClose={() => setShareOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
}
