import { describe, expect, it } from 'vitest';
import { buildShareUrl, decodePlanFromHash, encodePlanToHash } from '../shareCodec';
import type { Plan } from '../types';

const samplePlan: Plan = {
  id: 'plan_abc',
  name: 'Fútbol jueves',
  emoji: '⚽',
  currencySymbol: '$',
  date: '2026-12-22',
  participants: [
    { id: 'p1', name: 'Rodri', paymentInfo: 'rodri.mp' },
    { id: 'p2', name: 'Lucas', paymentInfo: '0000003100012345678901' },
    { id: 'p3', name: 'Santi' },
    { id: 'p4', name: 'Mati' },
    { id: 'p5', name: 'Tincho' },
    { id: 'p6', name: 'Fran' },
    { id: 'p7', name: 'Tomás' },
    { id: 'p8', name: 'Juan' },
    { id: 'p9', name: 'Fede' },
    { id: 'p10', name: 'Lucho' },
    { id: 'p11', name: 'Nico' },
  ],
  expenses: [
    {
      id: 'e1',
      title: 'Cancha',
      amountCents: 5500000,
      payers: [{ participantId: 'p1', amountCents: 5500000 }],
      splitMode: 'equal',
      participantIds: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11'],
      createdAt: '2026-12-22T20:00:00Z',
    },
    {
      id: 'e2',
      title: 'Cena',
      amountCents: 6400000,
      payers: [
        { participantId: 'p2', amountCents: 5000000 },
        { participantId: 'p3', amountCents: 1400000 },
      ],
      splitMode: 'equal',
      participantIds: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'],
      createdAt: '2026-12-22T22:00:00Z',
    },
    {
      id: 'e3',
      title: 'After',
      amountCents: 2500000,
      payers: [{ participantId: 'p1', amountCents: 2500000 }],
      splitMode: 'exact',
      participantIds: ['p1', 'p2', 'p3'],
      exactShares: [
        { participantId: 'p1', amountCents: 1000000 },
        { participantId: 'p2', amountCents: 1000000 },
        { participantId: 'p3', amountCents: 500000 },
      ],
      createdAt: '2026-12-22T23:50:00Z',
    },
  ],
  createdAt: '2026-12-22T20:00:00Z',
  updatedAt: '2026-12-22T23:50:00Z',
};

describe('shareCodec', () => {
  it('round-trips a full 11-person plan with compact hash under 1000 chars', () => {
    const hash = encodePlanToHash(samplePlan);
    expect(hash.startsWith('#v=')).toBe(true);
    expect(hash.length).toBeLessThan(1000);

    const decoded = decodePlanFromHash(hash);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.plan.name).toBe('Fútbol jueves');
    expect(decoded.plan.emoji).toBe('⚽');
    expect(decoded.plan.participants).toHaveLength(11);
    expect(decoded.plan.participants[0].paymentInfo).toBe('rodri.mp');
    expect(decoded.plan.expenses).toHaveLength(3);
    expect(decoded.plan.expenses[1].payers).toHaveLength(2);
    expect(decoded.plan.expenses[2].splitMode).toBe('exact');
    expect(decoded.plan.expenses[2].exactShares).toHaveLength(3);
  });

  it('builds a valid full share URL using hash fragment', () => {
    const url = buildShareUrl(samplePlan, 'https://garpen.ar/');
    expect(url.startsWith('https://garpen.ar/#v=')).toBe(true);
  });

  it('rejects empty or corrupted hashes safely', () => {
    expect(decodePlanFromHash('').ok).toBe(false);
    expect(decodePlanFromHash('#other=123').ok).toBe(false);
    expect(decodePlanFromHash('#v=not_valid_compressed_data!!!').ok).toBe(false);
  });
});
