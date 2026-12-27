import { create } from 'zustand';
import type { Contact, Expense, Participant, Plan } from '../domain/types';
import { planRepository, type ThemePreference } from '../storage/planRepository';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function mergeContacts(
  existing: Contact[],
  participants: Array<{ name: string; paymentInfo?: string }>,
): Contact[] {
  const now = new Date().toISOString();
  const byKey = new Map<string, Contact>(
    existing.map((c) => [c.name.trim().toLocaleLowerCase('es-AR'), { ...c }]),
  );

  for (const p of participants) {
    const trimmedName = p.name.trim();
    if (!trimmedName) continue;
    const key = trimmedName.toLocaleLowerCase('es-AR');
    const info = p.paymentInfo?.trim();
    const prev = byKey.get(key);

    if (prev) {
      byKey.set(key, {
        ...prev,
        name: trimmedName,
        paymentInfo: info ? info : prev.paymentInfo,
        lastUsedAt: now,
      });
    } else {
      byKey.set(key, {
        id: createId('c'),
        name: trimmedName,
        ...(info ? { paymentInfo: info } : {}),
        lastUsedAt: now,
      });
    }
  }

  return [...byKey.values()]
    .sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt))
    .slice(0, 60);
}

export interface CreatePlanInput {
  name: string;
  emoji: string;
  currencySymbol: string;
  date: string;
  participants: Array<{ name: string; paymentInfo?: string }>;
}

export interface SaveExpenseInput {
  title: string;
  amountCents: number;
  payers: Expense['payers'];
  splitMode: Expense['splitMode'];
  participantIds: string[];
  exactShares?: Expense['exactShares'];
}

interface DeletedExpenseSnapshot {
  planId: string;
  expense: Expense;
  index: number;
}

interface GarpenState {
  plans: Plan[];
  contacts: Contact[];
  theme: ThemePreference;
  lastDeletedExpense: DeletedExpenseSnapshot | null;

  createPlan: (input: CreatePlanInput) => string;
  updatePlan: (
    planId: string,
    patch: Partial<Pick<Plan, 'name' | 'emoji' | 'currencySymbol' | 'date'>>,
  ) => void;
  deletePlan: (planId: string) => void;
  toggleArchivePlan: (planId: string) => void;

  addParticipant: (planId: string, name: string, paymentInfo?: string) => Participant | null;
  updateParticipant: (
    planId: string,
    participantId: string,
    patch: Partial<Pick<Participant, 'name' | 'paymentInfo'>>,
  ) => void;
  removeParticipant: (planId: string, participantId: string) => { ok: boolean; reason?: string };

  addExpense: (planId: string, input: SaveExpenseInput) => Expense | null;
  updateExpense: (planId: string, expenseId: string, input: SaveExpenseInput) => void;
  deleteExpense: (planId: string, expenseId: string) => void;
  undoDeleteExpense: () => void;
  clearLastDeletedExpense: () => void;

  importSharedPlan: (sharedPlan: Plan) => string;
  setTheme: (theme: ThemePreference) => void;
}

export function applyThemeToDocument(theme: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? '#0B1117' : '#f8fafc');
  }
}

const initialPlans = planRepository.loadPlans();
const initialContacts = planRepository.loadContacts();
const initialTheme = planRepository.loadTheme();
applyThemeToDocument(initialTheme);

export const useGarpenStore = create<GarpenState>((set, get) => ({
  plans: initialPlans,
  contacts: initialContacts,
  theme: initialTheme,
  lastDeletedExpense: null,

  createPlan: (input) => {
    const now = new Date().toISOString();
    const id = createId('plan');
    const participants: Participant[] = input.participants
      .filter((p) => p.name.trim())
      .map((p) => ({
        id: createId('p'),
        name: p.name.trim(),
        ...(p.paymentInfo?.trim() ? { paymentInfo: p.paymentInfo.trim() } : {}),
      }));

    const newPlan: Plan = {
      id,
      name: input.name.trim() || 'Nuevo plan',
      emoji: input.emoji || '💸',
      currencySymbol: input.currencySymbol || '$',
      date: input.date,
      participants,
      expenses: [],
      createdAt: now,
      updatedAt: now,
    };

    const nextPlans = [newPlan, ...get().plans];
    const nextContacts = mergeContacts(get().contacts, participants);
    planRepository.savePlans(nextPlans);
    planRepository.saveContacts(nextContacts);

    set({ plans: nextPlans, contacts: nextContacts });
    return id;
  },

  updatePlan: (planId, patch) => {
    const now = new Date().toISOString();
    const nextPlans = get().plans.map((p) =>
      p.id === planId ? { ...p, ...patch, updatedAt: now } : p,
    );
    planRepository.savePlans(nextPlans);
    set({ plans: nextPlans });
  },

  deletePlan: (planId) => {
    const nextPlans = get().plans.filter((p) => p.id !== planId);
    planRepository.savePlans(nextPlans);
    set({ plans: nextPlans });
  },

  toggleArchivePlan: (planId) => {
    const now = new Date().toISOString();
    const nextPlans = get().plans.map((p) =>
      p.id === planId ? { ...p, archived: !p.archived, updatedAt: now } : p,
    );
    planRepository.savePlans(nextPlans);
    set({ plans: nextPlans });
  },

  addParticipant: (planId, name, paymentInfo) => {
    const trimmed = name.trim();
    if (!trimmed) return null;

    const plan = get().plans.find((p) => p.id === planId);
    if (!plan) return null;

    const duplicate = plan.participants.some(
      (p) => p.name.toLocaleLowerCase('es-AR') === trimmed.toLocaleLowerCase('es-AR'),
    );
    if (duplicate) return null;

    const trimmedInfo = paymentInfo?.trim();
    const participant: Participant = {
      id: createId('p'),
      name: trimmed,
      ...(trimmedInfo ? { paymentInfo: trimmedInfo } : {}),
    };

    const now = new Date().toISOString();
    const nextPlans = get().plans.map((p) =>
      p.id === planId
        ? { ...p, participants: [...p.participants, participant], updatedAt: now }
        : p,
    );
    const nextContacts = mergeContacts(get().contacts, [participant]);
    planRepository.savePlans(nextPlans);
    planRepository.saveContacts(nextContacts);

    set({ plans: nextPlans, contacts: nextContacts });
    return participant;
  },

  updateParticipant: (planId, participantId, patch) => {
    const now = new Date().toISOString();
    let updatedParticipant: Participant | null = null;

    const nextPlans = get().plans.map((plan) => {
      if (plan.id !== planId) return plan;
      return {
        ...plan,
        updatedAt: now,
        participants: plan.participants.map((p) => {
          if (p.id !== participantId) return p;
          const nextName = patch.name !== undefined ? patch.name.trim() || p.name : p.name;
          const nextInfo =
            patch.paymentInfo !== undefined
              ? patch.paymentInfo.trim() || undefined
              : p.paymentInfo;
          updatedParticipant = {
            id: p.id,
            name: nextName,
            ...(nextInfo ? { paymentInfo: nextInfo } : {}),
          };
          return updatedParticipant;
        }),
      };
    });

    const nextContacts = updatedParticipant
      ? mergeContacts(get().contacts, [updatedParticipant])
      : get().contacts;

    planRepository.savePlans(nextPlans);
    planRepository.saveContacts(nextContacts);
    set({ plans: nextPlans, contacts: nextContacts });
  },

  removeParticipant: (planId, participantId) => {
    const plan = get().plans.find((p) => p.id === planId);
    if (!plan) return { ok: false, reason: 'Plan no encontrado.' };

    const usedInExpense = plan.expenses.find(
      (e) =>
        e.payers.some((py) => py.participantId === participantId) ||
        e.participantIds.includes(participantId) ||
        (e.exactShares ?? []).some((s) => s.participantId === participantId && s.amountCents > 0),
    );
    if (usedInExpense) {
      return {
        ok: false,
        reason: `Participa en "${usedInExpense.title}". Quitalo de ese gasto primero.`,
      };
    }

    const now = new Date().toISOString();
    const nextPlans = get().plans.map((p) =>
      p.id === planId
        ? {
            ...p,
            participants: p.participants.filter((x) => x.id !== participantId),
            updatedAt: now,
          }
        : p,
    );
    planRepository.savePlans(nextPlans);
    set({ plans: nextPlans });
    return { ok: true };
  },

  addExpense: (planId, input) => {
    const plan = get().plans.find((p) => p.id === planId);
    if (!plan) return null;

    const now = new Date().toISOString();
    const fallbackTitle = `Gasto #${plan.expenses.length + 1}`;
    const expense: Expense = {
      id: createId('e'),
      title: input.title.trim() || fallbackTitle,
      amountCents: input.amountCents,
      payers: input.payers,
      splitMode: input.splitMode,
      participantIds: input.participantIds,
      ...(input.splitMode === 'exact' ? { exactShares: input.exactShares ?? [] } : {}),
      createdAt: now,
    };

    const nextPlans = get().plans.map((p) =>
      p.id === planId ? { ...p, expenses: [...p.expenses, expense], updatedAt: now } : p,
    );
    planRepository.savePlans(nextPlans);
    set({ plans: nextPlans });
    return expense;
  },

  updateExpense: (planId, expenseId, input) => {
    const now = new Date().toISOString();
    const nextPlans = get().plans.map((plan) => {
      if (plan.id !== planId) return plan;
      return {
        ...plan,
        updatedAt: now,
        expenses: plan.expenses.map((e, idx) =>
          e.id === expenseId
            ? {
                ...e,
                title: input.title.trim() || `Gasto #${idx + 1}`,
                amountCents: input.amountCents,
                payers: input.payers,
                splitMode: input.splitMode,
                participantIds: input.participantIds,
                exactShares: input.splitMode === 'exact' ? input.exactShares ?? [] : undefined,
              }
            : e,
        ),
      };
    });
    planRepository.savePlans(nextPlans);
    set({ plans: nextPlans });
  },

  deleteExpense: (planId, expenseId) => {
    const plan = get().plans.find((p) => p.id === planId);
    if (!plan) return;
    const index = plan.expenses.findIndex((e) => e.id === expenseId);
    if (index === -1) return;

    const removed = plan.expenses[index];
    const now = new Date().toISOString();
    const nextPlans = get().plans.map((p) =>
      p.id === planId
        ? { ...p, expenses: p.expenses.filter((e) => e.id !== expenseId), updatedAt: now }
        : p,
    );
    planRepository.savePlans(nextPlans);
    set({
      plans: nextPlans,
      lastDeletedExpense: { planId, expense: removed, index },
    });
  },

  undoDeleteExpense: () => {
    const snapshot = get().lastDeletedExpense;
    if (!snapshot) return;

    const now = new Date().toISOString();
    const nextPlans = get().plans.map((plan) => {
      if (plan.id !== snapshot.planId) return plan;
      if (plan.expenses.some((e) => e.id === snapshot.expense.id)) return plan;
      const copy = [...plan.expenses];
      const targetIndex = Math.min(Math.max(snapshot.index, 0), copy.length);
      copy.splice(targetIndex, 0, snapshot.expense);
      return { ...plan, expenses: copy, updatedAt: now };
    });

    planRepository.savePlans(nextPlans);
    set({ plans: nextPlans, lastDeletedExpense: null });
  },

  clearLastDeletedExpense: () => {
    set({ lastDeletedExpense: null });
  },

  importSharedPlan: (sharedPlan) => {
    const now = new Date().toISOString();
    const newPlanId = createId('plan');
    const idMap = new Map<string, string>();

    const participants: Participant[] = sharedPlan.participants.map((p) => {
      const newId = createId('p');
      idMap.set(p.id, newId);
      return {
        id: newId,
        name: p.name,
        ...(p.paymentInfo ? { paymentInfo: p.paymentInfo } : {}),
      };
    });

    const expenses: Expense[] = sharedPlan.expenses.map((e) => ({
      id: createId('e'),
      title: e.title,
      amountCents: e.amountCents,
      payers: e.payers.map((py) => ({
        participantId: idMap.get(py.participantId) ?? py.participantId,
        amountCents: py.amountCents,
      })),
      splitMode: e.splitMode,
      participantIds: e.participantIds.map((pid) => idMap.get(pid) ?? pid),
      ...(e.exactShares
        ? {
            exactShares: e.exactShares.map((s) => ({
              participantId: idMap.get(s.participantId) ?? s.participantId,
              amountCents: s.amountCents,
            })),
          }
        : {}),
      createdAt: e.createdAt || now,
    }));

    const cloned: Plan = {
      id: newPlanId,
      name: `${sharedPlan.name} (copia)`,
      emoji: sharedPlan.emoji,
      currencySymbol: sharedPlan.currencySymbol,
      date: sharedPlan.date,
      participants,
      expenses,
      createdAt: now,
      updatedAt: now,
    };

    const nextPlans = [cloned, ...get().plans];
    const nextContacts = mergeContacts(get().contacts, participants);
    planRepository.savePlans(nextPlans);
    planRepository.saveContacts(nextContacts);

    set({ plans: nextPlans, contacts: nextContacts });
    return newPlanId;
  },

  setTheme: (theme) => {
    planRepository.saveTheme(theme);
    applyThemeToDocument(theme);
    set({ theme });
  },
}));
