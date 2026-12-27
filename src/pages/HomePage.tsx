import { useState } from 'react';
import { ChevronRight, Plus, Trash2, Users, WifiOff } from 'lucide-react';
import { BRAND } from '../config/brand';
import { getPlanTotalCents } from '../domain/calculator';
import { formatMoney } from '../domain/money';
import type { Plan } from '../domain/types';
import { useGarpenStore } from '../store/useGarpenStore';
import { formatReadableDate } from '../utils/date';
import { CreatePlanModal } from '../components/CreatePlanModal';
import { Header } from '../components/Header';

interface HomePageProps {
  onOpenPlan: (planId: string) => void;
}

export function HomePage({ onOpenPlan }: HomePageProps) {
  const plans = useGarpenStore((s) => s.plans);
  const deletePlan = useGarpenStore((s) => s.deletePlan);

  const [createOpen, setCreateOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const renderPlanCard = (plan: Plan) => {
    const total = getPlanTotalCents(plan);
    const isConfirming = confirmDeleteId === plan.id;

    return (
      <div
        key={plan.id}
        className="group rounded-3xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm transition hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-emerald-500/40"
      >
        {isConfirming ? (
          <div className="flex min-h-12 items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-rose-600 dark:text-rose-400">
              ¿Eliminar "{plan.name}"?
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => {
                  deletePlan(plan.id);
                  setConfirmDeleteId(null);
                }}
                className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
              >
                Sí
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPlan(plan.id)}
              className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-2xl dark:bg-slate-800">
                {plan.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                  {plan.name}
                </h3>
                <div className="mt-0.5 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>{formatReadableDate(plan.date)}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {plan.participants.length}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span className="tabular-nums text-base font-extrabold text-slate-900 dark:text-white">
                  {formatMoney(total, plan.currencySymbol)}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteId(plan.id)}
              aria-label={`Eliminar ${plan.name}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-dvh bg-slate-50 pb-32 dark:bg-[#0B1117]">
      <Header />

      <main className="mx-auto max-w-lg px-4 pt-5">
        {plans.length === 0 ? (
          <div className="pt-8">
            <div className="rounded-3xl border border-emerald-200/70 bg-gradient-to-br from-emerald-500 to-teal-700 p-7 text-white shadow-xl shadow-emerald-600/20 dark:border-emerald-500/20">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                <WifiOff className="h-3.5 w-3.5" />
                Sin registro · Offline
              </div>
              <h1 className="mt-5 text-2xl font-extrabold leading-tight tracking-tight">
                {BRAND.tagline}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-emerald-50">
                {BRAND.description}
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-white text-sm font-extrabold text-emerald-800 shadow-sm transition hover:bg-emerald-50 active:scale-[0.98]"
              >
                <Plus className="h-4.5 w-4.5" />
                Crear mi primer plan
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <h1 className="px-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Mis planes
            </h1>
            <div className="space-y-2.5">{plans.map(renderPlanCard)}</div>
          </div>
        )}
      </main>

      {plans.length > 0 && (
        <div className="safe-bottom-fab pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center bg-gradient-to-t from-slate-50 via-slate-50/90 to-transparent px-4 pt-4 dark:from-[#0B1117] dark:via-[#0B1117]/90">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="pointer-events-auto flex h-14 w-full max-w-lg items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-extrabold text-white shadow-xl shadow-emerald-600/30 transition hover:bg-emerald-500 active:scale-[0.98]"
          >
            <Plus className="h-5 w-5" />
            Nuevo plan
          </button>
        </div>
      )}

      <CreatePlanModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(planId) => {
          setCreateOpen(false);
          onOpenPlan(planId);
        }}
      />
    </div>
  );
}
