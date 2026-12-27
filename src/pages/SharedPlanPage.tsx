import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Landmark,
  Users,
} from 'lucide-react';
import {
  calculatePlanBalances,
  getParticipantBreakdown,
  getPlanTotalCents,
  simplifyDebts,
} from '../domain/calculator';
import { formatMoney } from '../domain/money';
import { describeExpenseParticipants } from '../domain/subgroups';
import type { Plan } from '../domain/types';
import { copyToClipboard } from '../utils/clipboard';
import { formatReadableDate } from '../utils/date';
import { Header } from '../components/Header';

interface SharedPlanPageProps {
  plan: Plan | null;
  error?: string | null;
  isPreview?: boolean;
  onExitPreview?: () => void;
  onImportCopy?: (plan: Plan) => void;
  onGoHome: () => void;
  onNotify: (text: string) => void;
}

type DetailSection = 'transfers' | 'balances' | 'expenses';

export function SharedPlanPage({
  plan,
  error,
  isPreview = false,
  onExitPreview,
  onImportCopy,
  onGoHome,
  onNotify,
}: SharedPlanPageProps) {
  const [selectedParticipantId, setSelectedParticipantId] = useState<string | null>(null);
  const [section, setSection] = useState<DetailSection>('transfers');

  const computed = useMemo(() => {
    if (!plan) return null;
    const totalCents = getPlanTotalCents(plan);
    const balances = calculatePlanBalances(plan);
    const transfers = simplifyDebts(balances);
    const byId = new Map(plan.participants.map((p) => [p.id, p]));
    const selectedBreakdown = selectedParticipantId
      ? getParticipantBreakdown(plan, selectedParticipantId)
      : null;
    return { totalCents, balances, transfers, byId, selectedBreakdown };
  }, [plan, selectedParticipantId]);

  if (!plan || !computed) {
    return (
      <div className="min-h-dvh bg-slate-50 dark:bg-[#0B1117]">
        <Header onBack={onGoHome} backLabel="Inicio" />
        <main className="mx-auto max-w-lg px-4 pt-12 text-center">
          <div className="rounded-3xl border border-rose-200 bg-white p-8 shadow-sm dark:border-rose-500/30 dark:bg-slate-900">
            <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
            <h1 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">
              No pudimos abrir este enlace
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {error ?? 'El enlace puede estar incompleto o mal copiado.'}
            </p>
            <button
              type="button"
              onClick={onGoHome}
              className="mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-500"
            >
              Ir a Garpen
            </button>
          </div>
        </main>
      </div>
    );
  }

  const handleCopyAlias = async (alias: string, ownerName: string) => {
    const ok = await copyToClipboard(alias);
    if (ok) onNotify(`Alias de ${ownerName} copiado`);
  };

  const selectedParticipant = selectedParticipantId
    ? computed.byId.get(selectedParticipantId)
    : null;

  return (
    <div className="safe-bottom min-h-dvh bg-slate-50 pb-12 dark:bg-[#0B1117]">
      <Header
        onBack={isPreview ? onExitPreview : onGoHome}
        backLabel={isPreview ? 'Editar' : 'Garpen'}
      />

      {/* Read-only indicator banner */}
      <div
        className={`border-b px-4 py-2 text-center text-xs font-bold ${
          isPreview
            ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
            : 'border-emerald-200/70 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5" />
          {isPreview
            ? 'Vista previa de invitado — así lo ven los demás'
            : 'Vista de solo lectura'}
        </span>
      </div>

      <main className="mx-auto max-w-lg space-y-5 px-4 pt-5">
        {/* Plan hero */}
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-3xl shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
            {plan.emoji}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {plan.name}
            </h1>
            <p className="tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400">
              {formatReadableDate(plan.date)} · {plan.participants.length} personas · Total{' '}
              <span className="text-slate-800 dark:text-slate-200">
                {formatMoney(computed.totalCents, plan.currencySymbol)}
              </span>
            </p>
          </div>
        </div>

        {/* Interactive "¿Quién sos?" selector */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            ¿Quién sos?
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Tocá tu nombre para ver exactamente cuánto ponés o cobrás y en qué gastos estuviste.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {plan.participants.map((p) => {
              const active = selectedParticipantId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setSelectedParticipantId((prev) => (prev === p.id ? null : p.id))
                  }
                  className={`rounded-2xl border px-3.5 py-2 text-sm font-bold transition active:scale-95 ${
                    active
                      ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>

          {/* Personalized result card */}
          {selectedParticipant && computed.selectedBreakdown && (
            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              {computed.selectedBreakdown.balance.netCents === 0 ? (
                <div className="rounded-2xl bg-slate-100 p-4 text-center dark:bg-slate-800">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
                  <p className="mt-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
                    ¡{selectedParticipant.name}, estás al día!
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No tenés que transferir ni cobrar nada.
                  </p>
                </div>
              ) : computed.selectedBreakdown.balance.netCents < 0 ? (
                <div className="space-y-2.5 rounded-2xl bg-rose-50/80 p-4 dark:bg-rose-500/10">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Te toca transferir
                    </span>
                    <p className="tabular-nums text-2xl font-extrabold text-rose-700 dark:text-rose-300">
                      {formatMoney(
                        -computed.selectedBreakdown.balance.netCents,
                        plan.currencySymbol,
                      )}
                    </p>
                  </div>

                  {computed.selectedBreakdown.transfersOut.map((t, idx) => {
                    const receiver = computed.byId.get(t.toId);
                    return (
                      <div
                        key={`${t.toId}-${idx}`}
                        className="rounded-xl bg-white p-3 shadow-sm dark:bg-slate-900"
                      >
                        <div className="flex items-center justify-between gap-2 text-sm font-bold text-slate-900 dark:text-white">
                          <span>A {receiver?.name ?? '¿?'}</span>
                          <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatMoney(t.amountCents, plan.currencySymbol)}
                          </span>
                        </div>
                        {receiver?.paymentInfo && (
                          <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">
                              <Landmark className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{receiver.paymentInfo}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyAlias(receiver.paymentInfo!, receiver.name)
                              }
                              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 active:scale-95"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Copiar alias
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2.5 rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Te tienen que transferir
                    </span>
                    <p className="tabular-nums text-2xl font-extrabold text-emerald-800 dark:text-emerald-300">
                      {formatMoney(
                        computed.selectedBreakdown.balance.netCents,
                        plan.currencySymbol,
                      )}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    {computed.selectedBreakdown.transfersIn.map((t, idx) => {
                      const sender = computed.byId.get(t.fromId);
                      return (
                        <div
                          key={`${t.fromId}-${idx}`}
                          className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm font-bold text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                        >
                          <span>{sender?.name ?? '¿?'}</span>
                          <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatMoney(t.amountCents, plan.currencySymbol)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Filtered "Tus gastos" breakdown */}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Tus gastos ({computed.selectedBreakdown.expenses.length} de{' '}
                  {plan.expenses.length})
                </h3>
                {computed.selectedBreakdown.expenses.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No participaste en ningún gasto.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {computed.selectedBreakdown.expenses.map((item) => (
                      <div
                        key={item.expense.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800/70"
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-bold text-slate-900 dark:text-white">
                            {item.expense.title}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Total {formatMoney(item.expense.amountCents, plan.currencySymbol)}{' '}
                            · entre {item.splitCount}
                            {item.paidCents > 0
                              ? ` · Pagaste ${formatMoney(item.paidCents, plan.currencySymbol)}`
                              : ''}
                          </span>
                        </div>
                        <span className="tabular-nums shrink-0 font-extrabold text-slate-800 dark:text-slate-100">
                          {item.owedCents > 0
                            ? formatMoney(item.owedCents, plan.currencySymbol)
                            : 'No entrás'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Full transparency tabs */}
        <section className="space-y-3">
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/70 p-1 dark:bg-slate-800/80">
            {[
              { id: 'transfers' as const, label: 'Transferencias' },
              { id: 'balances' as const, label: 'Saldos' },
              { id: 'expenses' as const, label: 'Gastos' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`h-10 rounded-xl text-xs font-bold transition ${
                  section === item.id
                    ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {section === 'transfers' && (
            <div className="space-y-2">
              {computed.transfers.length === 0 ? (
                <div className="rounded-2xl bg-white p-6 text-center text-sm font-semibold text-slate-500 dark:bg-slate-900">
                  Están todos a mano.
                </div>
              ) : (
                computed.transfers.map((t, idx) => {
                  const from = computed.byId.get(t.fromId);
                  const to = computed.byId.get(t.toId);
                  return (
                    <div
                      key={`${t.fromId}-${t.toId}-${idx}`}
                      className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                          <span className="truncate">{from?.name}</span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-emerald-500" />
                          <span className="truncate">{to?.name}</span>
                        </div>
                        <span className="tabular-nums shrink-0 text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                          {formatMoney(t.amountCents, plan.currencySymbol)}
                        </span>
                      </div>
                      {to?.paymentInfo && (
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                          <span className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                            {to.paymentInfo}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyAlias(to.paymentInfo!, to.name)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Copy className="h-3 w-3" />
                            Copiar
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {section === 'balances' && (
            <div className="space-y-2">
              {plan.participants.map((p) => {
                const b = computed.balances.find((x) => x.participantId === p.id);
                const net = b?.netCents ?? 0;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {p.name}
                      </h4>
                      <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        Pagó {formatMoney(b?.paidCents ?? 0, plan.currencySymbol)} · Le toca{' '}
                        {formatMoney(b?.owedCents ?? 0, plan.currencySymbol)}
                      </p>
                    </div>
                    <span
                      className={`tabular-nums rounded-full px-2.5 py-1 text-xs font-extrabold ${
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
                );
              })}
            </div>
          )}

          {section === 'expenses' && (
            <div className="space-y-2">
              {plan.expenses.map((expense) => {
                const splitInfo =
                  expense.splitMode === 'exact'
                    ? {
                        shortLabel: 'Exactos',
                        detail: `${expense.exactShares?.length ?? 0} personas`,
                      }
                    : describeExpenseParticipants(
                        expense.participantIds,
                        plan.participants,
                      );
                const payersText =
                  expense.payers.length === 1
                    ? `Pagó ${computed.byId.get(expense.payers[0].participantId)?.name ?? '¿?'}`
                    : `Pagaron ${expense.payers.length} personas`;
                return (
                  <div
                    key={expense.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {expense.title}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {payersText}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <Users className="h-3 w-3" />
                          {splitInfo.shortLabel}
                        </span>
                        {splitInfo.detail && (
                          <span className="text-[11px] text-slate-400">
                            {splitInfo.detail}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 text-sm font-extrabold text-slate-900 dark:text-white">
                      {formatMoney(expense.amountCents, plan.currencySymbol)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Save editable copy CTA */}
        {!isPreview && onImportCopy && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onImportCopy(plan)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <Download className="h-4 w-4" />
              Guardar copia editable en mi Garpen
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
