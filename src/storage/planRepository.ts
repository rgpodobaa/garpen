import { BRAND } from '../config/brand';
import type { Contact, Plan } from '../domain/types';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface PlanRepository {
  loadPlans(): Plan[];
  savePlans(plans: Plan[]): void;
  loadContacts(): Contact[];
  saveContacts(contacts: Contact[]): void;
  loadTheme(): ThemePreference;
  saveTheme(theme: ThemePreference): void;
}

const KEYS = {
  plans: `${BRAND.storagePrefix}:plans`,
  contacts: `${BRAND.storagePrefix}:contacts`,
  theme: `${BRAND.storagePrefix}:theme`,
} as const;

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded or private browsing restriction
  }
}

export class LocalStoragePlanRepository implements PlanRepository {
  loadPlans(): Plan[] {
    const data = safeReadJson<unknown>(KEYS.plans, []);
    return Array.isArray(data) ? (data as Plan[]) : [];
  }

  savePlans(plans: Plan[]): void {
    safeWriteJson(KEYS.plans, plans);
  }

  loadContacts(): Contact[] {
    const data = safeReadJson<unknown>(KEYS.contacts, []);
    return Array.isArray(data) ? (data as Contact[]) : [];
  }

  saveContacts(contacts: Contact[]): void {
    safeWriteJson(KEYS.contacts, contacts);
  }

  loadTheme(): ThemePreference {
    const data = safeReadJson<unknown>(KEYS.theme, 'system');
    if (data === 'light' || data === 'dark' || data === 'system') return data;
    return 'system';
  }

  saveTheme(theme: ThemePreference): void {
    safeWriteJson(KEYS.theme, theme);
  }
}

export const planRepository: PlanRepository = new LocalStoragePlanRepository();
