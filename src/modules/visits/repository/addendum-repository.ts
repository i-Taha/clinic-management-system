import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';

export interface AddendumRow {
  id: string;
  noteId: string;
  bodyEnc: string;
  reason: string;
  createdBy: string;
  createdAt: string;
}

const COLUMNS = 'id, note_id AS noteId, body_enc AS bodyEnc, reason, created_by AS createdBy, created_at AS createdAt';

/** Addenda are append-only (DB triggers forbid update and delete). Body encrypted with AAD `note_addenda.body_enc.<rowId>`. */
export class AddendumRepository {
  constructor(
    private readonly db: Db,
    private readonly cipher: FieldCipher,
  ) {}

  Insert(row: { id: string; noteId: string; body: string; reason: string; createdBy: string; createdAt: string }): void {
    this.db
      .prepare('INSERT INTO note_addenda (id, note_id, body_enc, reason, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(row.id, row.noteId, this.cipher.Encrypt(row.body, `note_addenda.body_enc.${row.id}`), row.reason, row.createdBy, row.createdAt);
  }

  ListForNote(noteId: string): AddendumRow[] {
    return this.db.prepare(`SELECT ${COLUMNS} FROM note_addenda WHERE note_id = ? ORDER BY created_at, rowid`).all(noteId) as AddendumRow[];
  }

  CountForNote(noteId: string): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM note_addenda WHERE note_id = ?').get(noteId) as { n: number }).n;
  }

  ReadBody(row: AddendumRow): string {
    return this.cipher.Decrypt(row.bodyEnc, `note_addenda.body_enc.${row.id}`);
  }
}
