import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from 'lz-string';
import type { Expense, Plan, SplitMode } from './types';

export const SHARE_HASH_PREFIX = '#v=';

// Compact wire format v1 to keep shared links as short as possible
type WireParticipant = [id: string, name: string] | [id: string, name: string, paymentInfo: string];
type WirePayer = [participantIndex: number, amountCents: number];
type WireShare = [participantIndex: number, amountCents: number];
type WireExpense = [
  title: string,
  amountCents: number,
  payers: WirePayer[],
  mode: 0 | 1, // 0 = equal, 1 = exact
  split: number[] | WireShare[],
];

interface WirePlanV1 {
  v: 1;
  n: string;
  em: string;
  c: string;
  d: string;
  p: WireParticipant[];
  e: WireExpense[];
}

export function encodePlanToHash(plan: Plan): string {
  const indexById = new Map(plan.participants.map((p, idx) => [p.id, idx]));

  const participants: WireParticipant[] = plan.participants.map((p, idx) => {
    const shortId = idx.toString(36);
    const info = p.paymentInfo?.trim();
    return info ? [shortId, p.name, info] : [shortId, p.name];
  });

  const expenses: WireExpense[] = plan.expenses.map((expense) => {
    const payers: WirePayer[] = expense.payers
      .map((payer) => {
        const idx = indexById.get(payer.participantId);
        return idx === undefined ? null : ([idx, Math.round(payer.amountCents)] as WirePayer);
      })
      .filter((x): x is WirePayer => x !== null);

    if (expense.splitMode === 'exact' && expense.exactShares) {
      const shares: WireShare[] = expense.exactShares
        .filter((s) => s.amountCents > 0)
        .map((s) => {
          const idx = indexById.get(s.participantId);
          return idx === undefined ? null : ([idx, Math.round(s.amountCents)] as WireShare);
        })
        .filter((x): x is WireShare => x !== null);

      return [expense.title, Math.round(expense.amountCents), payers, 1, shares];
    }

    const includedIndices = [...new Set(expense.participantIds)]
      .map((id) => indexById.get(id))
      .filter((idx): idx is number => idx !== undefined);

    return [
      expense.title,
      Math.round(expense.amountCents),
      payers,
      0,
      includedIndices,
    ];
  });

  const wire: WirePlanV1 = {
    v: 1,
    n: plan.name,
    em: plan.emoji,
    c: plan.currencySymbol,
    d: plan.date,
    p: participants,
    e: expenses,
  };

  const compressed = compressToEncodedURIComponent(JSON.stringify(wire));
  return `${SHARE_HASH_PREFIX}${compressed}`;
}

export function buildShareUrl(plan: Plan, baseUrl?: string): string {
  const hash = encodePlanToHash(plan);
  if (baseUrl) {
    const cleanBase = baseUrl.split('#')[0];
    return `${cleanBase}${hash}`;
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${window.location.pathname}${hash}`;
  }
  return hash;
}

export function isSharedPlanHash(hash: string): boolean {
  return hash.startsWith(SHARE_HASH_PREFIX) && hash.length > SHARE_HASH_PREFIX.length;
}

export type DecodePlanResult =
  | { ok: true; plan: Plan }
  | { ok: false; error: string };

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function decodePlanFromHash(hash: string): DecodePlanResult {
  if (!isSharedPlanHash(hash)) {
    return { ok: false, error: 'El enlace no contiene datos de un plan.' };
  }

  const payload = hash.slice(SHARE_HASH_PREFIX.length);
  let jsonStr: string | null = null;
  try {
    jsonStr = decompressFromEncodedURIComponent(payload);
  } catch {
    return { ok: false, error: 'No pudimos leer el enlace. Puede estar cortado o dañado.' };
  }

  if (!jsonStr) {
    return { ok: false, error: 'El enlace está incompleto o corrupto.' };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(jsonStr);
  } catch {
    return { ok: false, error: 'El formato del enlace es inválido.' };
  }

  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Estructura de plan inválida.' };
  }

  const wire = raw as Partial<WirePlanV1>;
  if (wire.v !== 1) {
    return { ok: false, error: 'Esta versión del enlace no es compatible.' };
  }

  if (
    typeof wire.n !== 'string' ||
    typeof wire.c !== 'string' ||
    typeof wire.d !== 'string' ||
    !Array.isArray(wire.p) ||
    !Array.isArray(wire.e)
  ) {
    return { ok: false, error: 'Faltan datos esenciales en el enlace.' };
  }

  const participants = [];
  for (const item of wire.p) {
    if (!Array.isArray(item) || item.length < 2) {
      return { ok: false, error: 'Lista de participantes dañada.' };
    }
    const [id, name, paymentInfo] = item;
    if (typeof id !== 'string' || typeof name !== 'string' || !name.trim()) {
      return { ok: false, error: 'Participante inválido en el enlace.' };
    }
    participants.push({
      id: `sp_${id}`,
      name: name.trim(),
      ...(typeof paymentInfo === 'string' && paymentInfo.trim()
        ? { paymentInfo: paymentInfo.trim() }
        : {}),
    });
  }

  const validIndex = (idx: unknown): idx is number =>
    typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < participants.length;

  const now = new Date().toISOString();
  const expenses: Expense[] = [];

  for (let i = 0; i < wire.e.length; i++) {
    const item = wire.e[i];
    if (!Array.isArray(item) || item.length !== 5) {
      return { ok: false, error: 'Lista de gastos dañada.' };
    }
    const [title, amountCents, rawPayers, mode, rawSplit] = item;
    if (
      typeof title !== 'string' ||
      !isPositiveInt(amountCents) ||
      !Array.isArray(rawPayers) ||
      (mode !== 0 && mode !== 1) ||
      !Array.isArray(rawSplit)
    ) {
      return { ok: false, error: 'Un gasto del enlace tiene datos inválidos.' };
    }

    const payers = [];
    for (const rp of rawPayers) {
      if (!Array.isArray(rp) || rp.length !== 2 || !validIndex(rp[0]) || !isPositiveInt(rp[1])) {
        return { ok: false, error: 'Pagador inválido en el enlace.' };
      }
      payers.push({ participantId: participants[rp[0]].id, amountCents: rp[1] });
    }

    const splitMode: SplitMode = mode === 1 ? 'exact' : 'equal';
    if (splitMode === 'exact') {
      const exactShares = [];
      for (const rs of rawSplit) {
        if (!Array.isArray(rs) || rs.length !== 2 || !validIndex(rs[0]) || !isPositiveInt(rs[1])) {
          return { ok: false, error: 'División exacta inválida en el enlace.' };
        }
        exactShares.push({ participantId: participants[rs[0]].id, amountCents: rs[1] });
      }
      expenses.push({
        id: `se_${i}`,
        title,
        amountCents,
        payers,
        splitMode: 'exact',
        participantIds: exactShares.map((s) => s.participantId),
        exactShares,
        createdAt: now,
      });
    } else {
      const participantIds: string[] = [];
      for (const idx of rawSplit) {
        if (!validIndex(idx)) {
          return { ok: false, error: 'Participante de gasto inválido en el enlace.' };
        }
        participantIds.push(participants[idx].id);
      }
      expenses.push({
        id: `se_${i}`,
        title,
        amountCents,
        payers,
        splitMode: 'equal',
        participantIds,
        createdAt: now,
      });
    }
  }

  return {
    ok: true,
    plan: {
      id: `shared_${wire.d}`,
      name: wire.n,
      emoji: typeof wire.em === 'string' ? wire.em : '💸',
      currencySymbol: wire.c,
      date: wire.d,
      participants,
      expenses,
      createdAt: now,
      updatedAt: now,
    },
  };
}
