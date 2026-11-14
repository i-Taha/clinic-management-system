import type { Db } from '../../../shared/db';
import { Icd10Repository } from '../repository/icd10-repository';

export interface Icd10ImportResult {
  inserted: number;
  updated: number;
  rejected: Array<{ line: number; reason: string }>;
}

const MAX_CODE_LENGTH = 20;

/** Splits one CSV line (RFC 4180 subset: comma separated, optional double-quoted cells with "" escapes). */
export function SplitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quoted) {
      if (character === '"' && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        current += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      cells.push(current);
      current = '';
    } else {
      current += character;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

function FindProblem(code: string, description: string): string | null {
  if (!code || code.length > MAX_CODE_LENGTH || /\s/.test(code)) return 'invalid code';
  return description ? null : 'missing description';
}

/**
 * Loads an approved official ICD-10 list from CSV text with columns `code,description` (header row optional).
 * `source` is a mandatory citation of the list (name, version, publisher) stored on every row (G-12).
 * Existing codes are updated and re-activated; codes missing from the file are left untouched. Runs in one transaction.
 */
export function ImportIcd10Csv(db: Db, csvText: string, source: string): Icd10ImportResult {
  if (source.trim().length < 10) throw new Error('A citation of the official code list is required as source');
  const repository = new Icd10Repository(db);
  const result: Icd10ImportResult = { inserted: 0, updated: 0, rejected: [] };
  const lines = csvText.split(/\r?\n/);
  db.transaction(() => {
    lines.forEach((line, index) => {
      if (line.trim() === '') return;
      const [code = '', description = ''] = SplitCsvLine(line);
      if (index === 0 && code.toLowerCase() === 'code') return;
      const problem = FindProblem(code, description);
      if (problem) result.rejected.push({ line: index + 1, reason: problem });
      else if (repository.Upsert({ code, description, source: source.trim() })) result.inserted += 1;
      else result.updated += 1;
    });
  })();
  return result;
}
