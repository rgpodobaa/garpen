import type { Plan, SubgroupPreset } from './types';

function makeSubsetKey(ids: string[]): string {
  return [...new Set(ids)].sort().join('|');
}

function buildHumanDetail(
  includedIds: string[],
  allParticipants: Plan['participants'],
): string {
  const nameById = new Map(allParticipants.map((p) => [p.id, p.name]));
  const includedSet = new Set(includedIds);
  const excluded = allParticipants.filter((p) => !includedSet.has(p.id));

  if (excluded.length >= 1 && excluded.length <= 3) {
    return `Sin ${excluded.map((p) => p.name).join(', ')}`;
  }

  if (includedIds.length <= 3) {
    const names = includedIds
      .map((id) => nameById.get(id))
      .filter((n): n is string => Boolean(n));
    return `Solo ${names.join(', ')}`;
  }

  const firstNames = includedIds
    .slice(0, 2)
    .map((id) => nameById.get(id))
    .filter((n): n is string => Boolean(n));
  return `${firstNames.join(', ')} +${includedIds.length - firstNames.length}`;
}

/**
 * Extract unique participant subgroups previously used in a plan's expenses,
 * ordered from most recent to oldest. Excludes the full group (already covered
 * by the dedicated "Todos (N)" button).
 */
export function extractRecentSubgroups(plan: Plan): SubgroupPreset[] {
  const validIds = new Set(plan.participants.map((p) => p.id));
  const fullKey = makeSubsetKey(plan.participants.map((p) => p.id));
  const seen = new Set<string>();
  const presets: SubgroupPreset[] = [];

  // Expenses are stored chronologically; walk backwards for most recent first
  for (let i = plan.expenses.length - 1; i >= 0; i--) {
    const expense = plan.expenses[i];
    const ids =
      expense.splitMode === 'exact' && expense.exactShares
        ? expense.exactShares
            .filter((s) => s.amountCents > 0)
            .map((s) => s.participantId)
        : expense.participantIds;

    const cleanIds = [...new Set(ids)].filter((id) => validIds.has(id));
    if (cleanIds.length === 0) continue;

    const key = makeSubsetKey(cleanIds);
    if (key === fullKey || seen.has(key)) continue;

    seen.add(key);
    const isLastUsed = presets.length === 0 && i === plan.expenses.length - 1;

    presets.push({
      key,
      participantIds: cleanIds,
      label: isLastUsed
        ? `Último grupo (${cleanIds.length})`
        : `Grupo de ${cleanIds.length}`,
      detail: buildHumanDetail(cleanIds, plan.participants),
      isLastUsed,
    });
  }

  return presets;
}

export function describeExpenseParticipants(
  participantIds: string[],
  allParticipants: Plan['participants'],
): { shortLabel: string; detail: string } {
  const validSet = new Set(allParticipants.map((p) => p.id));
  const cleanIds = [...new Set(participantIds)].filter((id) => validSet.has(id));
  const total = allParticipants.length;

  if (cleanIds.length === total && total > 0) {
    return {
      shortLabel: `Todos (${total})`,
      detail: '',
    };
  }

  return {
    shortLabel: `${cleanIds.length} de ${total}`,
    detail: buildHumanDetail(cleanIds, allParticipants),
  };
}
