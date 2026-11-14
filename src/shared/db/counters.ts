import type { Db } from './database';

/**
 * Atomically increments and returns a named counter (MRN, invoice numbers, queue numbers...).
 * Call inside the same transaction as the record that uses the number.
 */
export function NextCounterValue(db: Db, name: string): number {
  db.prepare(
    'INSERT INTO counters (name, value) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET value = value + 1',
  ).run(name);
  const row = db.prepare('SELECT value FROM counters WHERE name = ?').get(name) as { value: number };
  return row.value;
}

/** Formats a counter as a zero-padded identifier, e.g. FormatNumber('MRN', 7) -> 'MRN-000007'. */
export function FormatNumber(prefix: string, value: number, width = 6): string {
  return `${prefix}-${String(value).padStart(width, '0')}`;
}
