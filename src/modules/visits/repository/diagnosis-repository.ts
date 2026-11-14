import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type { DiagnosisRow } from '../types/visit-types';

const SELECT = `SELECT id, visit_id AS visitId, icd10_code AS icd10Code, is_primary AS isPrimary,
  comment_enc AS commentEnc, created_by AS createdBy, created_at AS createdAt FROM diagnoses`;

interface RawDiagnosis extends Omit<DiagnosisRow, 'isPrimary'> {
  isPrimary: number;
}

function ToRow(raw: RawDiagnosis): DiagnosisRow {
  return { ...raw, isPrimary: raw.isPrimary === 1 };
}

/** Diagnoses of a visit. The optional comment is encrypted (AAD `diagnoses.comment_enc.<rowId>`). */
export class DiagnosisRepository {
  constructor(
    private readonly db: Db,
    private readonly cipher: FieldCipher,
  ) {}

  Insert(row: { id: string; visitId: string; icd10Code: string; isPrimary: boolean; comment: string | undefined; createdBy: string; createdAt: string }): void {
    this.db
      .prepare(
        `INSERT INTO diagnoses (id, visit_id, icd10_code, is_primary, comment_enc, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id,
        row.visitId,
        row.icd10Code,
        row.isPrimary ? 1 : 0,
        this.cipher.EncryptNullable(row.comment, `diagnoses.comment_enc.${row.id}`),
        row.createdBy,
        row.createdAt,
      );
  }

  ClearPrimary(visitId: string): void {
    this.db.prepare('UPDATE diagnoses SET is_primary = 0 WHERE visit_id = ? AND is_primary = 1').run(visitId);
  }

  MarkPrimary(id: string): void {
    this.db.prepare('UPDATE diagnoses SET is_primary = 1 WHERE id = ?').run(id);
  }

  Delete(id: string): void {
    this.db.prepare('DELETE FROM diagnoses WHERE id = ?').run(id);
  }

  FindById(id: string): DiagnosisRow | null {
    const raw = this.db.prepare(`${SELECT} WHERE id = ?`).get(id) as RawDiagnosis | undefined;
    return raw ? ToRow(raw) : null;
  }

  FindByCode(visitId: string, code: string): DiagnosisRow | null {
    const raw = this.db.prepare(`${SELECT} WHERE visit_id = ? AND icd10_code = ?`).get(visitId, code) as RawDiagnosis | undefined;
    return raw ? ToRow(raw) : null;
  }

  ListForVisit(visitId: string): DiagnosisRow[] {
    return (this.db.prepare(`${SELECT} WHERE visit_id = ? ORDER BY is_primary DESC, created_at, rowid`).all(visitId) as RawDiagnosis[]).map(ToRow);
  }

  Count(visitId: string): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM diagnoses WHERE visit_id = ?').get(visitId) as { n: number }).n;
  }

  /** Primary code and total per visit, for list views. */
  SummaryFor(visitId: string): { primaryCode: string | null; count: number } {
    const primary = this.db
      .prepare('SELECT icd10_code AS code FROM diagnoses WHERE visit_id = ? AND is_primary = 1')
      .get(visitId) as { code: string } | undefined;
    return { primaryCode: primary?.code ?? null, count: this.Count(visitId) };
  }

  ReadComment(row: DiagnosisRow): string | null {
    return this.cipher.DecryptNullable(row.commentEnc, `diagnoses.comment_enc.${row.id}`);
  }
}
