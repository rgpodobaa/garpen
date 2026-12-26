export interface Participant {
  id: string;
  name: string;
  paymentInfo?: string;
}

export interface Contact {
  id: string;
  name: string;
  paymentInfo?: string;
  lastUsedAt: string;
}

export interface ExpensePayer {
  participantId: string;
  amountCents: number;
}

export type SplitMode = 'equal' | 'exact';

export interface ExpenseShare {
  participantId: string;
  amountCents: number;
}

export interface Expense {
  id: string;
  title: string;
  amountCents: number;
  payers: ExpensePayer[];
  splitMode: SplitMode;
  participantIds: string[];
  exactShares?: ExpenseShare[];
  createdAt: string;
}

export interface Plan {
  id: string;
  name: string;
  emoji: string;
  currencySymbol: string;
  date: string; // YYYY-MM-DD
  participants: Participant[];
  expenses: Expense[];
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ParticipantBalance {
  participantId: string;
  paidCents: number;
  owedCents: number;
  netCents: number;
  expenseCount: number;
}

export interface Transfer {
  fromId: string;
  toId: string;
  amountCents: number;
}

export interface SubgroupPreset {
  key: string;
  participantIds: string[];
  label: string;
  detail: string;
  isLastUsed?: boolean;
}

export interface ParticipantExpenseDetail {
  expense: Expense;
  paidCents: number;
  owedCents: number;
  netCents: number;
  splitCount: number;
}

export interface ParticipantBreakdown {
  balance: ParticipantBalance;
  transfersOut: Transfer[];
  transfersIn: Transfer[];
  expenses: ParticipantExpenseDetail[];
}
