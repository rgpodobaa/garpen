import { useEffect, useState } from 'react';
import { ChevronDown, Copy, Plus, Sparkles, UserPlus, X } from 'lucide-react';
import { BRAND, PLAN_EMOJIS } from '../config/brand';
import { parseParticipantNames } from '../domain/participantsParser';
import type { Plan } from '../domain/types';
import { useGarpenStore } from '../store/useGarpenStore';
import { formatReadableDate, getTodayIsoDate } from '../utils/date';

interface DraftParticipant {
  name: string;
  paymentInfo?: string;
}

interface CreatePlanModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (planId: string) => void;
}

export function CreatePlanModal({ open, onClose, onCreated }: CreatePlanModalProps) {
  const plans = useGarpenStore((s) => s.plans);
  const contacts = useGarpenStore((s) => s.contacts);
  const createPlan = useGarpenStore((s) => s.createPlan);

  const [emoji, setEmoji] = useState<string>('💸');
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [currencySymbol, setCurrencySymbol] = useState<string>(BRAND.defaultCurrency);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [participants, setParticipants] = useState<DraftParticipant[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEmoji('💸');
    setEmojiPickerOpen(false);
    setName('');
    setDate(getTodayIsoDate());
    setCurrencySymbol(BRAND.defaultCurrency);
    setShowMoreOptions(false);
    setParticipants([]);
    setInputValue('');
    setPasteFeedback(null);
    setError(null);
  }, [open]);

  if (!open) return null;

  const existingKeys = new Set(
    participants.map((p) => p.name.trim().toLocaleLowerCase('es-AR')),
  );

  const addNames = (raw: string, showCount = false) => {
    const parsed = parseParticipantNames(raw);
    if (parsed.length === 0) return;

    const contactByKey = new Map(
      contacts.map((c) => [c.name.trim().toLocaleLowerCase('es-AR'), c]),
    );

    const added: DraftParticipant[] = [];
    for (const candidate of parsed) {
      const key = candidate.toLocaleLowerCase('es-AR');
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      const savedContact = contactByKey.get(key);
      added.push({
        name: candidate,
        ...(savedContact?.paymentInfo ? { paymentInfo: savedContact.paymentInfo } : {}),
      });
    }

    if (added.length > 0) {
      setParticipants((prev) => [...prev, ...added]);
      setError(null);
      if (showCount || added.length > 1) {
        setPasteFeedback(
          added.length === 1
            ? `Se sumó ${added[0].name}`
            : `Se sumaron ${added.length} personas`,
        );
        window.setTimeout(() => setPasteFeedback(null), 2600);
      }
    }
    setInputValue('');
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (
      pasted.includes('\n') ||
      pasted.includes(',') ||
      pasted.includes(';') ||
      /\d{1,3}\s*[.):\-–—]\s*\S+.*\s+\d{1,3}\s*[.):\-–—]\s*\S+/.test(pasted)
    ) {
      e.preventDefault();
      addNames(pasted, true);
    }
  };

  const handleCopyGroup = (sourcePlan: Plan) => {
    const added: DraftParticipant[] = [];
    for (const p of sourcePlan.participants) {
      const key = p.name.trim().toLocaleLowerCase('es-AR');
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      added.push({
        name: p.name,
        ...(p.paymentInfo ? { paymentInfo: p.paymentInfo } : {}),
      });
    }
    if (added.length > 0) {
      setParticipants((prev) => [...prev, ...added]);
      setPasteFeedback(`Grupo copiado de "${sourcePlan.name}" (${added.length})`);
      setError(null);
      window.setTimeout(() => setPasteFeedback(null), 2600);
    }
  };

  const handleAddContact = (contactName: string, paymentInfo?: string) => {
    const key = contactName.trim().toLocaleLowerCase('es-AR');
    if (existingKeys.has(key)) return;
    setParticipants((prev) => [
      ...prev,
      { name: contactName, ...(paymentInfo ? { paymentInfo } : {}) },
    ]);
    setError(null);
  };

  const handleRemoveParticipant = (index: number) => {
    setParticipants((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const finalParticipants = [...participants];
    if (inputValue.trim()) {
      const parsed = parseParticipantNames(inputValue);
      const localKeys = new Set(
        finalParticipants.map((p) => p.name.trim().toLocaleLowerCase('es-AR')),
      );
      for (const candidate of parsed) {
        const key = candidate.toLocaleLowerCase('es-AR');
        if (!localKeys.has(key)) {
          localKeys.add(key);
          finalParticipants.push({ name: candidate });
        }
      }
    }

    if (finalParticipants.length < 2) {
      setError('Agregá al menos 2 personas para poder dividir gastos.');
      return;
    }

    const planId = createPlan({
      name: name.trim() || 'Nuevo plan',
      emoji,
      currencySymbol,
      date,
      participants: finalParticipants,
    });
    onCreated(planId);
  };

  const suggestedContacts = contacts
    .filter((c) => !existingKeys.has(c.name.trim().toLocaleLowerCase('es-AR')))
    .slice(0, 10);

  const reusablePlans = plans.filter((p) => p.participants.length >= 2).slice(0, 3);
  const isToday = date === getTodayIsoDate();
  const optionsSummary = `${isToday ? 'hoy' : formatReadableDate(date)} · ${currencySymbol}`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-plan-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl dark:bg-slate-900"
      >
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <h2
            id="create-plan-title"
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
          >
            Nuevo plan
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {/* 1. Plan name with integrated emoji picker button */}
            <div className="space-y-2.5">
              <label
                htmlFor="plan-name"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Nombre del plan
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEmojiPickerOpen((v) => !v)}
                  aria-label="Elegir emoji"
                  title="Cambiar ícono"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-2xl transition hover:border-emerald-400 active:scale-95 dark:border-slate-700 dark:bg-slate-800/70"
                >
                  {emoji}
                </button>
                <input
                  id="plan-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Fútbol jueves, Asado sábado..."
                  autoFocus
                  className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base font-semibold text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                />
              </div>

              {emojiPickerOpen && (
                <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/60">
                  {PLAN_EMOJIS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setEmoji(item);
                        setEmojiPickerOpen(false);
                      }}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl transition active:scale-90 ${
                        emoji === item
                          ? 'bg-white shadow-sm ring-2 ring-emerald-500 dark:bg-slate-900'
                          : 'hover:bg-white/70 dark:hover:bg-slate-700'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Participants */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="participant-input"
                  className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  ¿Quiénes son? ({participants.length})
                </label>
                <span className="text-xs text-slate-400">
                  Pegá la lista de WhatsApp
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  id="participant-input"
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onPaste={handlePaste}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addNames(inputValue);
                    }
                  }}
                  placeholder="Nombre o pegá 1. Rodri, 2. Lucas..."
                  className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => addNames(inputValue)}
                  aria-label="Agregar persona"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white transition hover:bg-slate-800 active:scale-95 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>

              {pasteFeedback && (
                <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  {pasteFeedback}
                </div>
              )}

              {participants.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {participants.map((p, idx) => (
                    <span
                      key={`${p.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 py-1.5 pl-3 pr-2 text-sm font-semibold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200"
                    >
                      <span>{p.name}</span>
                      {p.paymentInfo && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                          title="Ya tiene alias guardado"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveParticipant(idx)}
                        aria-label={`Quitar a ${p.name}`}
                        className="flex h-5 w-5 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-200/80 dark:text-emerald-300 dark:hover:bg-emerald-500/30"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {reusablePlans.length > 0 && (
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-1">
                  <Copy className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  {reusablePlans.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleCopyGroup(p)}
                      className="flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800 dark:border-slate-700 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:bg-emerald-500/10"
                    >
                      <span>{p.emoji}</span>
                      <span>{p.name}</span>
                      <span className="text-slate-400">({p.participants.length})</span>
                    </button>
                  ))}
                </div>
              )}

              {suggestedContacts.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="flex items-center gap-1 text-xs font-semibold text-slate-400">
                    <UserPlus className="h-3 w-3" />
                    Frecuentes
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleAddContact(c.name, c.paymentInfo)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:bg-emerald-500/15"
                      >
                        + {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {error && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}
            </div>

            {/* Collapsible date & currency (hidden by default) */}
            <div>
              <button
                type="button"
                onClick={() => setShowMoreOptions((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                <span>Fecha y moneda ({optionsSummary})</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition ${showMoreOptions ? 'rotate-180' : ''}`}
                />
              </button>

              {showMoreOptions && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="plan-date"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                    >
                      Fecha
                    </label>
                    <input
                      id="plan-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white"
                    />
                  </div>
                  <div>
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Moneda
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/70">
                      {BRAND.currencyOptions.map((symbol) => (
                        <button
                          key={symbol}
                          type="button"
                          onClick={() => setCurrencySymbol(symbol)}
                          className={`rounded-xl py-1.5 text-sm font-bold transition ${
                            currencySymbol === symbol
                              ? 'bg-white text-emerald-700 shadow-sm dark:bg-emerald-600 dark:text-white'
                              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {symbol}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="safe-bottom border-t border-slate-100 bg-white px-5 pt-3 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="submit"
              className="flex h-13 w-full items-center justify-center rounded-2xl bg-emerald-600 text-base font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 active:scale-[0.98]"
            >
              Crear plan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
