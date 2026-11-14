import { NormalizeForIndex } from '../../../shared/crypto';
import type { NameAlternative, SearchCriteria } from '../repository/patient-repository';
import type { PatientRecord } from '../types/patient-types';
import { ParseIsoDate, PhoneDigits } from '../validation/patient-rules';

export const MIN_NAME_CHARS = 3;

export type ParsedQuery =
  | { kind: 'list' }
  | { kind: 'search'; shape: 'mrn' | 'dob' | 'phone' | 'name'; criteria: SearchCriteria }
  | { kind: 'invalid'; message: string };

function ParseDob(text: string): string | null {
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const iso = us ? `${us[3]}-${String(us[1]).padStart(2, '0')}-${String(us[2]).padStart(2, '0')}` : text;
  return ParseIsoDate(iso) ? iso : null;
}

function BuildNameAlternatives(normalized: string): NameAlternative[] {
  const comma = normalized.indexOf(',');
  if (comma >= 0) {
    return [{ lastPrefix: normalized.slice(0, comma).trim(), first: normalized.slice(comma + 1).trim() }];
  }
  const tokens = normalized.split(' ').filter(Boolean);
  const head = tokens[0] as string;
  if (tokens.length === 1) return [{ lastPrefix: head }, { first: head }];
  const tail = tokens[tokens.length - 1] as string;
  return [
    { first: head, lastPrefix: tokens.slice(1).join(' ') },
    { first: tail, lastPrefix: tokens.slice(0, -1).join(' ') },
  ];
}

function ParseName(text: string): ParsedQuery {
  const normalized = NormalizeForIndex(text);
  const tooShort = normalized.length < MIN_NAME_CHARS && !/[\s,]/.test(normalized);
  if (tooShort) return { kind: 'invalid', message: `Enter at least ${MIN_NAME_CHARS} characters` };
  const alternatives = BuildNameAlternatives(normalized);
  const usable = alternatives.filter(
    (alt) => (alt.lastPrefix === undefined || alt.lastPrefix.length >= MIN_NAME_CHARS) && alt.first !== '',
  );
  if (usable.length === 0) {
    return { kind: 'invalid', message: `Enter at least ${MIN_NAME_CHARS} characters of the last name` };
  }
  return { kind: 'search', shape: 'name', criteria: { kind: 'name', alternatives: usable } };
}

/**
 * Classifies the free-text query: MRN, date of birth, phone, or name. Everything is matched through blind indexes
 * (or the MRN column); the text is never concatenated into SQL, so SQL metacharacters are just text (AC-PAT-002-4).
 */
export function ParseSearchQuery(raw: string | undefined): ParsedQuery {
  const text = (raw ?? '').trim();
  if (text === '') return { kind: 'list' };

  const mrn = /^mrn-?(\d{1,9})$/i.exec(text);
  if (mrn) {
    const mrnText = `MRN-${String(mrn[1]).padStart(6, '0')}`;
    return { kind: 'search', shape: 'mrn', criteria: { kind: 'mrn', mrn: mrnText } };
  }
  const dob = ParseDob(text);
  if (dob) return { kind: 'search', shape: 'dob', criteria: { kind: 'birthDate', birthDate: dob } };
  if (/^[+\d\s().-]+$/.test(text)) {
    const digits = PhoneDigits(text);
    if (!digits) return { kind: 'invalid', message: 'Enter a complete 10-digit phone number' };
    return { kind: 'search', shape: 'phone', criteria: { kind: 'phone', phone: digits } };
  }
  return ParseName(text);
}

/** Post-filter for the 3-character last-name bucket: full prefix / exact first name after decryption. */
export function MatchesName(record: Pick<PatientRecord, 'firstName' | 'lastName'>, alternatives: NameAlternative[]): boolean {
  const first = NormalizeForIndex(record.firstName);
  const last = NormalizeForIndex(record.lastName);
  return alternatives.some(
    (alt) =>
      (alt.first === undefined || first === alt.first) &&
      (alt.lastPrefix === undefined || last.startsWith(alt.lastPrefix)),
  );
}

export function SortByName<T extends Pick<PatientRecord, 'firstName' | 'lastName' | 'mrn'>>(records: T[]): T[] {
  return [...records].sort(
    (a, b) =>
      NormalizeForIndex(a.lastName).localeCompare(NormalizeForIndex(b.lastName)) ||
      NormalizeForIndex(a.firstName).localeCompare(NormalizeForIndex(b.firstName)) ||
      a.mrn.localeCompare(b.mrn),
  );
}
