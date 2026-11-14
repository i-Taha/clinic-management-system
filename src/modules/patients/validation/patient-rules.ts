/** Pure, clock-injected business rules for patient data (BR-PAT-02/03, G-11). No I/O. */

export const MAX_AGE_YEARS = 120;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface IsoParts {
  year: number;
  month: number;
  day: number;
}

/** Parses a real calendar date (rejects 2024-02-31). */
export function ParseIsoDate(value: string): IsoParts | null {
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  const valid =
    probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
  return valid ? { year, month, day } : null;
}

export function ToIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Completed years between a birth date and `today` (both YYYY-MM-DD). */
export function AgeOn(birthDate: string, today: string): number {
  const birth = ParseIsoDate(birthDate);
  const now = ParseIsoDate(today);
  if (!birth || !now) return 0;
  let age = now.year - birth.year;
  if (now.month < birth.month || (now.month === birth.month && now.day < birth.day)) age -= 1;
  return age;
}

/**
 * G-11 / BR-PAT-03: today is accepted; a future date or an age above 120 completed years is rejected.
 * Returns the error message or null.
 */
export function ValidateBirthDate(birthDate: string, today: string): string | null {
  if (!ParseIsoDate(birthDate)) return 'Enter a valid date (YYYY-MM-DD)';
  if (birthDate > today) return 'Date of birth cannot be in the future';
  if (AgeOn(birthDate, today) > MAX_AGE_YEARS) {
    return `Date of birth implies an age above ${MAX_AGE_YEARS} years; please check it`;
  }
  return null;
}

/** Coarse band shown to roles without patients.read_full (security-design 4.3). */
export function AgeBand(age: number): string {
  if (age < 18) return '0-17';
  if (age < 40) return '18-39';
  if (age < 65) return '40-64';
  return '65+';
}

/** Returns the 10 digits of a US phone number, or null when it is not a valid 10-digit number. */
export function PhoneDigits(value: string): string | null {
  if (!/^[+\d\s().-]+$/.test(value)) return null;
  let digits = value.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  return digits.length === 10 ? digits : null;
}

/** Canonical storage/display format NNN-NNN-NNNN. */
export function FormatPhone(digits: string): string {
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function NormalizePhone(value: string): string | null {
  const digits = PhoneDigits(value);
  return digits ? FormatPhone(digits) : null;
}

/** Masks all but the last 4 digits: ***-***-1234. */
export function MaskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  return `***-***-${digits.slice(-4)}`;
}

/** a***@d***.com */
export function MaskEmail(email: string | null): string | null {
  if (!email) return null;
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  const host = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot) : '';
  return `${local.charAt(0)}***@${host.charAt(0)}***${tld}`;
}

/** Pragmatic email check (one @, non-empty local part, dotted domain, 2+ char TLD, no whitespace). */
export function IsValidEmail(value: string): boolean {
  if (/\s/.test(value)) return false;
  const parts = value.split('@');
  if (parts.length !== 2 || !parts[0]) return false;
  const labels = (parts[1] as string).split('.');
  return (
    labels.length >= 2 &&
    labels.every((label) => label.length > 0) &&
    (labels[labels.length - 1] as string).length >= 2
  );
}

export const NAME_PATTERN = /^[\p{L}][\p{L}\p{M}'. -]*$/u;
export const POSTAL_PATTERN = /^[0-9]{5}$|^[0-9]{5}-[0-9]{4}$/;
