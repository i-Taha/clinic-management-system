import type { Db } from '../../../shared/db';
import type { Icd10Entry } from '../types/visit-types';

const MAX_RESULTS = 25;

/** Escapes LIKE wildcards so user text is matched literally. */
function EscapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** Local ICD-10 subset (reference data, no PHI). Only active codes can be used for diagnoses. */
export class Icd10Repository {
  constructor(private readonly db: Db) {}

  FindActive(code: string): Icd10Entry | null {
    return (
      (this.db
        .prepare('SELECT code, description, source FROM icd10_codes WHERE code = ? AND is_active = 1')
        .get(code) as Icd10Entry | undefined) ?? null
    );
  }

  FindAny(code: string): Icd10Entry | null {
    return (
      (this.db.prepare('SELECT code, description, source FROM icd10_codes WHERE code = ?').get(code) as Icd10Entry | undefined) ??
      null
    );
  }

  /** Code-prefix or description match; code matches first. */
  Search(query: string, limit = MAX_RESULTS): Icd10Entry[] {
    const pattern = EscapeLike(query.trim());
    return this.db
      .prepare(
        `SELECT code, description, source FROM icd10_codes
          WHERE is_active = 1 AND (code LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')
          ORDER BY CASE WHEN code LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, code
          LIMIT ?`,
      )
      .all(`${pattern}%`, `%${pattern}%`, `${pattern}%`, limit) as Icd10Entry[];
  }

  /** Inserts or updates one reference code (used by the CSV importer). Returns true when the row was new. */
  Upsert(entry: Icd10Entry): boolean {
    const existed = this.FindAny(entry.code) !== null;
    this.db
      .prepare(
        `INSERT INTO icd10_codes (code, description, is_active, source) VALUES (?, ?, 1, ?)
         ON CONFLICT(code) DO UPDATE SET description = excluded.description, is_active = 1, source = excluded.source`,
      )
      .run(entry.code, entry.description, entry.source);
    return !existed;
  }

  Count(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM icd10_codes').get() as { n: number }).n;
  }
}
