import {
  calculateExpenseShares,
  calculatePlanBalances,
  getPlanTotalCents,
  simplifyDebts,
} from './calculator';
import { formatMoney } from './money';
import type { Plan } from './types';

export interface WhatsAppSummaryOptions {
  includeExpenses?: boolean;
  includeShareUrl?: boolean;
  shareUrl?: string;
  roundToInteger?: boolean;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function buildWhatsAppSummary(
  plan: Plan,
  options: WhatsAppSummaryOptions = {},
): string {
  const {
    includeExpenses = true,
    includeShareUrl = true,
    shareUrl,
    roundToInteger = false,
  } = options;

  const totalCents = getPlanTotalCents(plan);
  const balances = calculatePlanBalances(plan);
  const transfers = simplifyDebts(balances);
  const byId = new Map(plan.participants.map((p) => [p.id, p]));

  const lines: string[] = [];
  const headerEmoji = plan.emoji ? `${plan.emoji} ` : '';
  lines.push(`${headerEmoji}*${plan.name}* (${formatShortDate(plan.date)})`);
  lines.push(
    `Total: ${formatMoney(totalCents, plan.currencySymbol, { roundToInteger })} · ${plan.participants.length} pers.`,
  );

  if (includeExpenses && plan.expenses.length > 0) {
    lines.push('');
    lines.push('🧾 *Gastos:*');
    for (const expense of plan.expenses) {
      const shares = calculateExpenseShares(expense);
      const count = shares.filter((s) => s.amountCents > 0).length;
      const modeTag =
        expense.splitMode === 'exact'
          ? 'montos exactos'
          : count === plan.participants.length
            ? `todos (${count})`
            : `${count} pers.`;
      lines.push(
        `• ${expense.title}: ${formatMoney(expense.amountCents, plan.currencySymbol, { roundToInteger })} (${modeTag})`,
      );
    }
  }

  lines.push('');
  if (transfers.length === 0) {
    lines.push('✅ *¡Están todos a mano!* No hace falta transferir.');
  } else {
    lines.push('💸 *Cómo quedamos:*');
    for (const transfer of transfers) {
      const fromName = byId.get(transfer.fromId)?.name ?? '¿?';
      const toName = byId.get(transfer.toId)?.name ?? '¿?';
      lines.push(
        `• ${fromName} → ${toName}: ${formatMoney(transfer.amountCents, plan.currencySymbol, { roundToInteger })}`,
      );
    }

    const receiverIds = [...new Set(transfers.map((t) => t.toId))];
    const receiversWithInfo = receiverIds
      .map((id) => byId.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p?.paymentInfo?.trim()));

    if (receiversWithInfo.length > 0) {
      lines.push('');
      lines.push('🏦 *Datos para transferir:*');
      for (const receiver of receiversWithInfo) {
        lines.push(`• ${receiver.name}: ${receiver.paymentInfo!.trim()}`);
      }
    }
  }

  if (includeShareUrl && shareUrl) {
    lines.push('');
    lines.push('🔗 Ver tu detalle en Garpen:');
    lines.push(shareUrl);
  }

  return lines.join('\n');
}
