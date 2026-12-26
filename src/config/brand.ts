export const BRAND = {
  name: 'Garpen',
  tagline: 'Dividí al toque, quedá a mano',
  description:
    'Cargá los gastos en el momento, incluso cuando algunos se van antes, y mandá quién le paga a quién por WhatsApp.',
  defaultCurrency: '$',
  currencyOptions: ['$', 'US$', '€'] as const,
  storagePrefix: 'garpen:v1',
} as const;

export const PLAN_EMOJIS = ['💸', '⚽', '🥩', '🍕', '✈️', '🍺', '🎁', '🎉'] as const;
