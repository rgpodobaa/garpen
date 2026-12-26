import type {
  Expense,
  ExpenseShare,
  ParticipantBalance,
  ParticipantBreakdown,
  ParticipantExpenseDetail,
  Plan,
  Transfer,
} from './types';

/**
 * Calculate each participant's exact share (in integer cents) for an expense.
 * In 'equal' mode, remainder cents are distributed deterministically (+1 cent each)
 * following the order of participantIds, guaranteeing sum(shares) === expense.amountCents.
 */
export function calculateExpenseShares(expense: Expense): ExpenseShare[] {
  if (expense.amountCents <= 0) return [];

  if (expense.splitMode === 'exact') {
    const shares = (expense.exactShares ?? []).filter((s) => s.amountCents > 0);
    return shares.map((s) => ({
      participantId: s.participantId,
      amountCents: Math.round(s.amountCents),
    }));
  }

  const ids = [...new Set(expense.participantIds)];
  if (ids.length === 0) return [];

  const baseShare = Math.floor(expense.amountCents / ids.length);
  const remainder = expense.amountCents % ids.length;

  return ids.map((participantId, index) => ({
    participantId,
    amountCents: baseShare + (index < remainder ? 1 : 0),
  }));
}

/**
 * Compute total paid, total owed, net balance, and participated expense count for each participant.
 */
export function calculatePlanBalances(plan: Plan): ParticipantBalance[] {
  const paidMap = new Map<string, number>();
  const owedMap = new Map<string, number>();
  const countMap = new Map<string, number>();

  for (const participant of plan.participants) {
    paidMap.set(participant.id, 0);
    owedMap.set(participant.id, 0);
    countMap.set(participant.id, 0);
  }

  for (const expense of plan.expenses) {
    for (const payer of expense.payers) {
      paidMap.set(
        payer.participantId,
        (paidMap.get(payer.participantId) ?? 0) + Math.round(payer.amountCents),
      );
    }

    const shares = calculateExpenseShares(expense);
    for (const share of shares) {
      owedMap.set(
        share.participantId,
        (owedMap.get(share.participantId) ?? 0) + Math.round(share.amountCents),
      );
      if (share.amountCents > 0) {
        countMap.set(
          share.participantId,
          (countMap.get(share.participantId) ?? 0) + 1,
        );
      }
    }
  }

  return plan.participants.map((participant) => {
    const paidCents = paidMap.get(participant.id) ?? 0;
    const owedCents = owedMap.get(participant.id) ?? 0;
    return {
      participantId: participant.id,
      paidCents,
      owedCents,
      netCents: paidCents - owedCents,
      expenseCount: countMap.get(participant.id) ?? 0,
    };
  });
}

/**
 * Simplify debts into a minimal set of transfers.
 * Step 1: Exact cancellation matching (|debt| === credit) -> resolves in 1 transfer.
 * Step 2: Greedy largest-debtor to largest-creditor matching.
 * Guarantees at most N - 1 transfers and preserves exact zero-sum balances.
 */
export function simplifyDebts(balances: ParticipantBalance[]): Transfer[] {
  const debtors: Array<{ id: string; amount: number }> = [];
  const creditors: Array<{ id: string; amount: number }> = [];

  for (const b of balances) {
    if (b.netCents < 0) {
      debtors.push({ id: b.participantId, amount: -b.netCents });
    } else if (b.netCents > 0) {
      creditors.push({ id: b.participantId, amount: b.netCents });
    }
  }

  const transfers: Transfer[] = [];

  // Step 1: Exact matches
  for (let i = debtors.length - 1; i >= 0; i--) {
    const debtor = debtors[i];
    const matchIndex = creditors.findIndex(
      (creditor) => creditor.amount === debtor.amount && creditor.amount > 0,
    );
    if (matchIndex !== -1) {
      const creditor = creditors[matchIndex];
      transfers.push({
        fromId: debtor.id,
        toId: creditor.id,
        amountCents: debtor.amount,
      });
      debtor.amount = 0;
      creditor.amount = 0;
    }
  }

  // Step 2: Greedy matching
  const activeDebtors = debtors
    .filter((d) => d.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const activeCreditors = creditors
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  while (activeDebtors.length > 0 && activeCreditors.length > 0) {
    activeDebtors.sort((a, b) => b.amount - a.amount);
    activeCreditors.sort((a, b) => b.amount - a.amount);

    const debtor = activeDebtors[0];
    const creditor = activeCreditors[0];
    const amount = Math.min(debtor.amount, creditor.amount);

    if (amount > 0) {
      transfers.push({
        fromId: debtor.id,
        toId: creditor.id,
        amountCents: amount,
      });
    }

    debtor.amount -= amount;
    creditor.amount -= amount;

    if (debtor.amount === 0) activeDebtors.shift();
    if (creditor.amount === 0) activeCreditors.shift();
  }

  return transfers;
}

export function getPlanTotalCents(plan: Plan): number {
  return plan.expenses.reduce((sum, expense) => sum + expense.amountCents, 0);
}

/**
 * Compute detailed breakdown for a single participant (used by "¿Quién sos?" in read-only view).
 */
export function getParticipantBreakdown(
  plan: Plan,
  participantId: string,
): ParticipantBreakdown {
  const balances = calculatePlanBalances(plan);
  const transfers = simplifyDebts(balances);

  const balance: ParticipantBalance = balances.find(
    (b) => b.participantId === participantId,
  ) ?? {
    participantId,
    paidCents: 0,
    owedCents: 0,
    netCents: 0,
    expenseCount: 0,
  };

  const transfersOut = transfers.filter((t) => t.fromId === participantId);
  const transfersIn = transfers.filter((t) => t.toId === participantId);

  const expenses: ParticipantExpenseDetail[] = [];

  for (const expense of plan.expenses) {
    const shares = calculateExpenseShares(expense);
    const share = shares.find((s) => s.participantId === participantId);
    const paidCents = expense.payers
      .filter((p) => p.participantId === participantId)
      .reduce((sum, p) => sum + p.amountCents, 0);
    const owedCents = share?.amountCents ?? 0;

    if (paidCents > 0 || owedCents > 0) {
      expenses.push({
        expense,
        paidCents,
        owedCents,
        netCents: paidCents - owedCents,
        splitCount: shares.filter((s) => s.amountCents > 0).length,
      });
    }
  }

  return {
    balance,
    transfersOut,
    transfersIn,
    expenses,
  };
}
