import { describe, expect, it } from 'vitest';
import { buildWhatsAppSummary } from '../whatsapp';
import type { Plan } from '../types';

const plan: Plan = {
  id: 'p',
  name: 'Asado sábado',
  emoji: '🥩',
  currencySymbol: '$',
  date: '2026-12-22',
  participants: [
    { id: '1', name: 'Rodri', paymentInfo: 'rodri.mp' },
    { id: '2', name: 'Lucas', paymentInfo: 'lucas.alias' },
    { id: '3', name: 'Fede' },
  ],
  expenses: [
    {
      id: 'e1',
      title: 'Carne',
      amountCents: 3000000,
      payers: [{ participantId: '1', amountCents: 3000000 }],
      splitMode: 'equal',
      participantIds: ['1', '2', '3'],
      createdAt: '',
    },
    {
      id: 'e2',
      title: 'Fernet',
      amountCents: 1200000,
      payers: [{ participantId: '1', amountCents: 1200000 }],
      splitMode: 'equal',
      participantIds: ['1', '2'],
      createdAt: '',
    },
  ],
  createdAt: '',
  updatedAt: '',
};

describe('buildWhatsAppSummary', () => {
  it('includes expenses, transfers, creditor payment info only, and share URL', () => {
    const text = buildWhatsAppSummary(plan, {
      includeExpenses: true,
      includeShareUrl: true,
      shareUrl: 'https://garpen.ar/#v=abc',
    });

    expect(text).toContain('🥩 *Asado sábado* (22/12)');
    expect(text).toContain('Total: $ 42.000 · 3 pers.');
    expect(text).toContain('• Carne: $ 30.000 (todos (3))');
    expect(text).toContain('• Fernet: $ 12.000 (2 pers.)');
    expect(text).toContain('• Lucas → Rodri: $ 16.000');
    expect(text).toContain('• Fede → Rodri: $ 10.000');
    expect(text).toContain('• Rodri: rodri.mp');
    // Lucas owes money so his alias must not appear in transfer target info
    expect(text).not.toContain('lucas.alias');
    expect(text).toContain('https://garpen.ar/#v=abc');
  });

  it('omits expenses and share URL when disabled', () => {
    const text = buildWhatsAppSummary(plan, {
      includeExpenses: false,
      includeShareUrl: false,
      shareUrl: 'https://garpen.ar/#v=abc',
    });
    expect(text).not.toContain('Gastos:');
    expect(text).not.toContain('https://garpen.ar/#v=abc');
  });
});
