/**
 * Parse a single positive Argentine-style monetary token into integer cents.
 * Rules:
 * - If comma ',' is present, '.' are thousands separators and ',' is decimal separator (e.g. "12.500,50").
 * - If only '.' is present:
 *   - Multiple dots => thousands separators (e.g. "1.250.000").
 *   - Single dot with 1 or 2 trailing digits => decimal separator (e.g. "1250.5", "1250.50").
 *   - Single dot with exactly 3 trailing digits => thousands separator (e.g. "12.500").
 */
export function parseMoneyToken(rawToken: string): number | null {
  const cleaned = rawToken.trim().replace(/\s+/g, '').replace(/\$/g, '');
  if (!cleaned) return null;

  let normalized: string;

  if (cleaned.includes(',')) {
    // Reject multiple commas or negative signs
    const commaCount = (cleaned.match(/,/g) ?? []).length;
    if (commaCount > 1) return null;
    if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(cleaned)) {
      return null;
    }
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes('.')) {
    const dotCount = (cleaned.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      if (!/^\d{1,3}(\.\d{3})+$/.test(cleaned)) return null;
      normalized = cleaned.replace(/\./g, '');
    } else {
      const [, decPart] = cleaned.split('.');
      if (decPart.length === 3 && /^\d{1,3}\.\d{3}$/.test(cleaned)) {
        // Argentine thousands separator: 12.500 => 12500
        normalized = cleaned.replace('.', '');
      } else if (decPart.length >= 1 && decPart.length <= 2 && /^\d+\.\d{1,2}$/.test(cleaned)) {
        // Decimal dot: 1250.5 or 1250.50
        normalized = cleaned;
      } else {
        return null;
      }
    }
  } else {
    if (!/^\d+$/.test(cleaned)) return null;
    normalized = cleaned;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;

  const cents = Math.round(parsed * 100);
  if (!Number.isSafeInteger(cents)) return null;
  return cents;
}

/**
 * Parse a money input supporting inline addition, e.g. "4500+1800+250" or "12.500,50 + 3.200".
 * Returns total positive integer cents, or null if invalid or <= 0.
 */
export function parseMoneyExpression(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Reject trailing/leading '+' or empty segments like "100++200"
  if (trimmed.startsWith('+') || trimmed.endsWith('+')) return null;

  const parts = trimmed.split('+');
  let totalCents = 0;

  for (const part of parts) {
    const tokenCents = parseMoneyToken(part);
    if (tokenCents === null) return null;
    totalCents += tokenCents;
  }

  if (totalCents <= 0 || !Number.isSafeInteger(totalCents)) return null;
  return totalCents;
}

/**
 * Parse a money input allowing 0 (useful for exact share / multi-payer fields).
 */
export function parseMoneyOrZero(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return 0;
  if (trimmed.includes('+')) {
    const parts = trimmed.split('+');
    let total = 0;
    for (const part of parts) {
      const value = parseMoneyToken(part);
      if (value === null) return null;
      total += value;
    }
    return Number.isSafeInteger(total) ? total : null;
  }
  return parseMoneyToken(trimmed);
}

export interface FormatMoneyOptions {
  roundToInteger?: boolean;
  alwaysShowCents?: boolean;
  signed?: boolean;
}

/**
 * Format integer cents in Argentine locale style:
 * - "$ 12.500" when cents % 100 === 0 (unless alwaysShowCents)
 * - "$ 12.500,50" when cents has non-zero fractional part
 */
export function formatMoney(
  cents: number,
  currencySymbol = '$',
  options: FormatMoneyOptions = {},
): string {
  const { roundToInteger = false, alwaysShowCents = false, signed = false } = options;

  let valueCents = Math.round(cents);
  if (roundToInteger) {
    valueCents = Math.round(valueCents / 100) * 100;
  }

  const isNegative = valueCents < 0;
  const absCents = Math.abs(valueCents);
  const integerPart = Math.floor(absCents / 100);
  const decimalPart = absCents % 100;

  const formattedInt = integerPart
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  const showCents = alwaysShowCents || (!roundToInteger && decimalPart !== 0);
  const formattedNumber = showCents
    ? `${formattedInt},${decimalPart.toString().padStart(2, '0')}`
    : formattedInt;

  const signPrefix = isNegative ? '- ' : signed && valueCents > 0 ? '+ ' : '';
  return `${signPrefix}${currencySymbol} ${formattedNumber}`;
}

/**
 * Format integer cents into a plain editable input value (without symbol or thousands dots).
 */
export function formatCentsForInput(cents: number): string {
  if (cents === 0) return '';
  const integerPart = Math.floor(Math.abs(cents) / 100);
  const decimalPart = Math.abs(cents) % 100;
  if (decimalPart === 0) return `${integerPart}`;
  return `${integerPart},${decimalPart.toString().padStart(2, '0')}`;
}
