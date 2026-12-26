import { describe, expect, it } from 'vitest';
import {
  calculateExpenseShares,
  calculatePlanBalances,
  getParticipantBreakdown,
  simplifyDebts,
} from '../calculator';
import type { Expense, Plan } from '../types';

function assertTransfersSettleToZero(balances: ReturnType<typeof calculatePlanBalances>) {
  const sum = balances.reduce((acc, b) => acc + b.netCents, 0);
  expect(sum).toBe(0);

  const transfers = simplifyDebts(balances);
  const net = new Map(balances.map((b) => [b.participantId, b.netCents]));

  for (const t of transfers) {
    expect(t.amountCents).toBeGreaterThan(0);
    expect(t.fromId).not.toBe(t.toId);
    net.set(t.fromId, (net.get(t.fromId) ?? 0) + t.amountCents);
    net.set(t.toId, (net.get(t.toId) ?? 0) - t.amountCents);
  }

  for (const [, remaining] of net) {
    expect(remaining).toBe(0);
  }

  const nonZeroCount = balances.filter((b) => b.netCents !== 0).length;
  if (nonZeroCount > 0) {
    expect(transfers.length).toBeLessThanOrEqual(nonZeroCount - 1);
  } else {
    expect(transfers).toHaveLength(0);
  }

  return transfers;
}

describe('calculateExpenseShares', () => {
  it('distributes indivisible cents deterministically with exact total', () => {
    const expense: Expense = {
      id: 'e1',
      title: 'Pizza',
      amountCents: 10000, // $ 100,00
      payers: [{ participantId: 'a', amountCents: 10000 }],
      splitMode: 'equal',
      participantIds: ['a', 'b', 'c'],
      createdAt: '',
    };
    const shares = calculateExpenseShares(expense);
    expect(shares).toEqual([
      { participantId: 'a', amountCents: 3334 },
      { participantId: 'b', amountCents: 3333 },
      { participantId: 'c', amountCents: 3333 },
    ]);
    expect(shares.reduce((s, x) => s + x.amountCents, 0)).toBe(10000);
  });

  it('handles $10 divided by 7', () => {
    const ids = ['1', '2', '3', '4', '5', '6', '7'];
    const expense: Expense = {
      id: 'e2',
      title: 'Caramelos',
      amountCents: 1000,
      payers: [{ participantId: '1', amountCents: 1000 }],
      splitMode: 'equal',
      participantIds: ids,
      createdAt: '',
    };
    const shares = calculateExpenseShares(expense);
    expect(shares.reduce((s, x) => s + x.amountCents, 0)).toBe(1000);
    expect(shares.map((s) => s.amountCents)).toEqual([143, 143, 143, 143, 143, 143, 142]);
  });

  it('supports exact split mode', () => {
    const expense: Expense = {
      id: 'e3',
      title: 'Regalo',
      amountCents: 1500000,
      payers: [{ participantId: 'a', amountCents: 1500000 }],
      splitMode: 'exact',
      participantIds: ['a', 'b'],
      exactShares: [
        { participantId: 'a', amountCents: 1000000 },
        { participantId: 'b', amountCents: 500000 },
      ],
      createdAt: '',
    };
    expect(calculateExpenseShares(expense)).toEqual([
      { participantId: 'a', amountCents: 1000000 },
      { participantId: 'b', amountCents: 500000 },
    ]);
  });
});

describe('simplifyDebts', () => {
  it('prioritizes exact cancellations', () => {
    const transfers = assertTransfersSettleToZero([
      { participantId: 'a', paidCents: 0, owedCents: 1000, netCents: -1000, expenseCount: 1 },
      { participantId: 'b', paidCents: 0, owedCents: 2000, netCents: -2000, expenseCount: 1 },
      { participantId: 'c', paidCents: 1000, owedCents: 0, netCents: 1000, expenseCount: 1 },
      { participantId: 'd', paidCents: 2000, owedCents: 0, netCents: 2000, expenseCount: 1 },
    ]);
    expect(transfers).toHaveLength(2);
    expect(transfers).toContainEqual({ fromId: 'a', toId: 'c', amountCents: 1000 });
    expect(transfers).toContainEqual({ fromId: 'b', toId: 'd', amountCents: 2000 });
  });

  it('handles multi-payer and exact-share plans end-to-end', () => {
    const plan: Plan = {
      id: 'multi',
      name: 'Asado',
      emoji: '🥩',
      currencySymbol: '$',
      date: '2026-12-22',
      participants: [
        { id: 'a', name: 'Ana' },
        { id: 'b', name: 'Beto' },
        { id: 'c', name: 'Carla' },
      ],
      expenses: [
        {
          id: 'e1',
          title: 'Carne',
          amountCents: 3000000,
          payers: [
            { participantId: 'a', amountCents: 2000000 },
            { participantId: 'b', amountCents: 1000000 },
          ],
          splitMode: 'equal',
          participantIds: ['a', 'b', 'c'],
          createdAt: '',
        },
        {
          id: 'e2',
          title: 'Bebidas',
          amountCents: 1200000,
          payers: [{ participantId: 'c', amountCents: 1200000 }],
          splitMode: 'exact',
          participantIds: ['a', 'b'],
          exactShares: [
            { participantId: 'a', amountCents: 700000 },
            { participantId: 'b', amountCents: 500000 },
          ],
          createdAt: '',
        },
      ],
      createdAt: '',
      updatedAt: '',
    };

    const balances = calculatePlanBalances(plan);
    // Ana: paid 20k, owed 17k -> +3k
    // Beto: paid 10k, owed 15k -> -5k
    // Carla: paid 12k, owed 10k -> +2k
    expect(balances.find((b) => b.participantId === 'a')?.netCents).toBe(300000);
    expect(balances.find((b) => b.participantId === 'b')?.netCents).toBe(-500000);
    expect(balances.find((b) => b.participantId === 'c')?.netCents).toBe(200000);

    const transfers = assertTransfersSettleToZero(balances);
    expect(transfers).toHaveLength(2);
  });
});

describe('real scenario: 11 football -> 8 dinner -> 5 after', () => {
  it('computes exact per-person costs, breakdown and minimal settlement', () => {
    const participants = [
      'Rodri',
      'Lucas',
      'Santi',
      'Mati',
      'Tincho',
      'Fran',
      'Tomás',
      'Juan',
      'Fede',
      'Lucho',
      'Nico',
    ].map((name, i) => ({ id: `p${i + 1}`, name }));

    const all11 = participants.map((p) => p.id);
    const group8 = all11.slice(0, 8);
    const group5 = all11.slice(0, 5);

    const plan: Plan = {
      id: 'futbol',
      name: 'Fútbol jueves',
      emoji: '⚽',
      currencySymbol: '$',
      date: '2026-12-22',
      participants,
      expenses: [
        {
          id: 'e1',
          title: 'Cancha',
          amountCents: 5500000, // $ 55.000 / 11 = $ 5.000 c/u
          payers: [{ participantId: 'p1', amountCents: 5500000 }],
          splitMode: 'equal',
          participantIds: all11,
          createdAt: '',
        },
        {
          id: 'e2',
          title: 'Cena',
          amountCents: 6400000, // $ 64.000 / 8 = $ 8.000 c/u
          payers: [{ participantId: 'p2', amountCents: 6400000 }],
          splitMode: 'equal',
          participantIds: group8,
          createdAt: '',
        },
        {
          id: 'e3',
          title: 'Hielo y bebida',
          amountCents: 800000, // $ 8.000 / 8 = $ 1.000 c/u
          payers: [{ participantId: 'p3', amountCents: 800000 }],
          splitMode: 'equal',
          participantIds: group8,
          createdAt: '',
        },
        {
          id: 'e4',
          title: 'After',
          amountCents: 2500000, // $ 25.000 / 5 = $ 5.000 c/u
          payers: [{ participantId: 'p1', amountCents: 2500000 }],
          splitMode: 'equal',
          participantIds: group5,
          createdAt: '',
        },
      ],
      createdAt: '',
      updatedAt: '',
    };

    const balances = calculatePlanBalances(plan);

    // Players 9, 10, 11 (only football): owed $5.000
    expect(balances.find((b) => b.participantId === 'p9')?.owedCents).toBe(500000);
    expect(balances.find((b) => b.participantId === 'p9')?.expenseCount).toBe(1);

    // Players 6, 7, 8 (football + dinner + drinks): $5.000 + $8.000 + $1.000 = $14.000
    expect(balances.find((b) => b.participantId === 'p6')?.owedCents).toBe(1400000);
    expect(balances.find((b) => b.participantId === 'p6')?.expenseCount).toBe(3);

    // Players 4, 5 (football + dinner + drinks + after): $14.000 + $5.000 = $19.000
    expect(balances.find((b) => b.participantId === 'p4')?.owedCents).toBe(1900000);
    expect(balances.find((b) => b.participantId === 'p4')?.expenseCount).toBe(4);

    // Rodri (p1): paid 55k + 25k = 80k, owed 19k -> +61k
    expect(balances.find((b) => b.participantId === 'p1')?.netCents).toBe(6100000);
    // Lucas (p2): paid 64k, owed 19k -> +45k
    expect(balances.find((b) => b.participantId === 'p2')?.netCents).toBe(4500000);
    // Santi (p3): paid 8k, owed 19k -> -11k
    expect(balances.find((b) => b.participantId === 'p3')?.netCents).toBe(-1100000);

    assertTransfersSettleToZero(balances);

    // Breakdown for Fede (p9, only football)
    const fede = getParticipantBreakdown(plan, 'p9');
    expect(fede.expenses).toHaveLength(1);
    expect(fede.expenses[0].expense.title).toBe('Cancha');
    expect(fede.expenses[0].owedCents).toBe(500000);
    expect(fede.transfersOut.reduce((s, t) => s + t.amountCents, 0)).toBe(500000);
    expect(fede.transfersIn).toHaveLength(0);
  });
});
