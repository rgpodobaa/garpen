import { describe, expect, it } from 'vitest';
import { extractRecentSubgroups, describeExpenseParticipants } from '../subgroups';
import type { Plan } from '../types';

function makePlan11To8To5(): Plan {
  const names = [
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
  ];
  const participants = names.map((name, i) => ({ id: `p${i + 1}`, name }));
  const all11 = participants.map((p) => p.id);
  const group8 = all11.slice(0, 8);
  const group5 = all11.slice(0, 5);

  return {
    id: 'plan-1',
    name: 'Fútbol jueves',
    emoji: '⚽',
    currencySymbol: '$',
    date: '2026-12-22',
    participants,
    expenses: [
      {
        id: 'e1',
        title: 'Cancha',
        amountCents: 5500000,
        payers: [{ participantId: 'p1', amountCents: 5500000 }],
        splitMode: 'equal',
        participantIds: all11,
        createdAt: '2026-12-22T20:00:00Z',
      },
      {
        id: 'e2',
        title: 'Cena',
        amountCents: 6400000,
        payers: [{ participantId: 'p2', amountCents: 6400000 }],
        splitMode: 'equal',
        participantIds: group8,
        createdAt: '2026-12-22T22:00:00Z',
      },
      {
        id: 'e3',
        title: 'Bebida',
        amountCents: 800000,
        payers: [{ participantId: 'p3', amountCents: 800000 }],
        splitMode: 'equal',
        participantIds: group8,
        createdAt: '2026-12-22T22:30:00Z',
      },
      {
        id: 'e4',
        title: 'After',
        amountCents: 2500000,
        payers: [{ participantId: 'p1', amountCents: 2500000 }],
        splitMode: 'equal',
        participantIds: group5,
        createdAt: '2026-12-22T23:50:00Z',
      },
    ],
    createdAt: '2026-12-22T20:00:00Z',
    updatedAt: '2026-12-22T23:50:00Z',
  };
}

describe('extractRecentSubgroups', () => {
  it('detects 8 and 5 subgroups deduplicated and marks the most recent as last used', () => {
    const plan = makePlan11To8To5();
    const presets = extractRecentSubgroups(plan);

    expect(presets).toHaveLength(2);
    expect(presets[0].participantIds).toHaveLength(5);
    expect(presets[0].isLastUsed).toBe(true);
    expect(presets[0].label).toBe('Último grupo (5)');

    expect(presets[1].participantIds).toHaveLength(8);
    expect(presets[1].isLastUsed).toBe(false);
    expect(presets[1].label).toBe('Grupo de 8');
    expect(presets[1].detail).toBe('Sin Fede, Lucho, Nico');
  });

  it('describes full and partial expense participant lists', () => {
    const plan = makePlan11To8To5();
    expect(describeExpenseParticipants(plan.participants.map((p) => p.id), plan.participants)).toEqual({
      shortLabel: 'Todos (11)',
      detail: '',
    });
    expect(
      describeExpenseParticipants(
        plan.participants.slice(0, 8).map((p) => p.id),
        plan.participants,
      ),
    ).toEqual({
      shortLabel: '8 de 11',
      detail: 'Sin Fede, Lucho, Nico',
    });
  });
});
