import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type { NoteRow, NoteType } from '../types/visit-types';

const COLUMNS = `id, visit_id AS visitId, note_type AS noteType, body_enc AS bodyEnc, status, content_mac AS contentMac,
  created_by AS createdBy, created_at AS createdAt, updated_at AS updatedAt, signed_by AS signedBy, signed_at AS signedAt`;

/** Clinical notes. The body is encrypted (AAD `clinical_notes.body_enc.<rowId>`); signed rows are locked by a DB trigger. */
export class NoteRepository {
  constructor(
    private readonly db: Db,
    private readonly cipher: FieldCipher,
  ) {}

  Insert(row: { id: string; visitId: string; noteType: NoteType; body: string; createdBy: string; nowIso: string }): void {
    this.db
      .prepare(
        `INSERT INTO clinical_notes (id, visit_id, note_type, body_enc, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'draft', ?, ?, ?)`,
      )
      .run(row.id, row.visitId, row.noteType, this.cipher.Encrypt(row.body, `clinical_notes.body_enc.${row.id}`), row.createdBy, row.nowIso, row.nowIso);
  }

  /** Draft edit; the `status = 'draft'` guard plus the DB trigger make editing a signed note impossible. */
  UpdateDraftBody(id: string, body: string, nowIso: string): boolean {
    const result = this.db
      .prepare(`UPDATE clinical_notes SET body_enc = ?, updated_at = ? WHERE id = ? AND status = 'draft'`)
      .run(this.cipher.Encrypt(body, `clinical_notes.body_enc.${id}`), nowIso, id);
    return result.changes === 1;
  }

  Sign(id: string, signedBy: string, contentMac: string, nowIso: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE clinical_notes SET status = 'signed', content_mac = ?, signed_by = ?, signed_at = ?, updated_at = ?
          WHERE id = ? AND status = 'draft'`,
      )
      .run(contentMac, signedBy, nowIso, nowIso, id);
    return result.changes === 1;
  }

  FindById(id: string): NoteRow | null {
    return (this.db.prepare(`SELECT ${COLUMNS} FROM clinical_notes WHERE id = ?`).get(id) as NoteRow | undefined) ?? null;
  }

  ListForVisit(visitId: string): NoteRow[] {
    return this.db.prepare(`SELECT ${COLUMNS} FROM clinical_notes WHERE visit_id = ? ORDER BY created_at, rowid`).all(visitId) as NoteRow[];
  }

  ReadBody(row: NoteRow): string {
    return this.cipher.Decrypt(row.bodyEnc, `clinical_notes.body_enc.${row.id}`);
  }
}
