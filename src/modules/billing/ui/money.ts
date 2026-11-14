/** Money is whole cents everywhere (G-29); these helpers never use floating point. */

export function FormatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const rest = String(absolute % 100).padStart(2, '0');
  return `${sign}$${Math.floor(absolute / 100).toLocaleString('en-US')}.${rest}`;
}

const DIGITS = /^\d+$/;
const MAX_WHOLE_DIGITS = 9;

/** "12.5" -> 1250, "12" -> 1200, "12.345" -> NaN (not a whole number of cents). */
export function ParseDollarsToCents(text: string): number {
  const [whole = '', fraction = '', ...extra] = text.trim().split('.');
  const validFraction = fraction === '' ? !text.trim().includes('.') : DIGITS.test(fraction) && fraction.length <= 2;
  if (extra.length > 0 || !DIGITS.test(whole) || whole.length > MAX_WHOLE_DIGITS || !validFraction) return Number.NaN;
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

/** 1250 -> "12.50" for input fields. */
export function CentsToInput(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

export function FormatDate(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '';
}
