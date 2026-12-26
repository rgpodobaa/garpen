import { describe, expect, it } from 'vitest';
import { parseParticipantNames } from '../participantsParser';

describe('parseParticipantNames', () => {
  it('parses a numbered WhatsApp football list of 11 players', () => {
    const whatsappList = `
      1. Rodri
      2. Lucas
      3) Fede
      4- Nico
      5 - Lucho
      6. Santi
      7. Mati
      8. Tincho
      9. Fran
      10. Tomás
      ✅ 11. Juan
    `;
    expect(parseParticipantNames(whatsappList)).toEqual([
      'Rodri',
      'Lucas',
      'Fede',
      'Nico',
      'Lucho',
      'Santi',
      'Mati',
      'Tincho',
      'Fran',
      'Tomás',
      'Juan',
    ]);
  });

  it('parses comma/semicolon lists and deduplicates case-insensitively', () => {
    expect(parseParticipantNames('Ana, Juan; ana, Pedro,  JUAN , Sofi')).toEqual([
      'Ana',
      'Juan',
      'Pedro',
      'Sofi',
    ]);
  });

  it('strips bullet markers and emojis', () => {
    expect(parseParticipantNames('- Diego\n• Sofía\n* Martín\n⚽ Juli')).toEqual([
      'Diego',
      'Sofía',
      'Martín',
      'Juli',
    ]);
  });

  it('splits inline numbered lists when newlines were collapsed into spaces', () => {
    const collapsed =
      '1. Rodri 2. Lucas 3) Fede 4 - Nico 5. Lucho';
    expect(parseParticipantNames(collapsed)).toEqual([
      'Rodri',
      'Lucas',
      'Fede',
      'Nico',
      'Lucho',
    ]);
  });
});
