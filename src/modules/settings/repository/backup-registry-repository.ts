import type { Db } from '../../../shared/db';
import type { BackupKind, BackupRegistryEntry, BackupStatus } from '../types/backup-types';

const SELECT_COLUMNS = `id, kind, file_name AS fileName, size_bytes AS sizeBytes, sha256, app_version AS appVersion,
  status, detail, created_by AS createdBy, created_at AS createdAt`;

/** SQL for `backups_registry` (list of backup/restore operations and file checksums). */
export class BackupRegistryRepository {
  constructor(private readonly db: Db) {}

  Insert(
    db: Db,
    row: {
      id: string;
      kind: BackupKind;
      fileName: string;
      status: BackupStatus;
      appVersion: string;
      detail?: string | null;
      createdBy: string;
      createdAt: string;
    },
  ): void {
    db.prepare(
      `INSERT INTO backups_registry (id, kind, file_name, status, app_version, detail, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      row.id,
      row.kind,
      row.fileName,
      row.status,
      row.appVersion,
      row.detail ?? null,
      row.createdBy,
      row.createdAt,
    );
  }

  Complete(db: Db, id: string, fields: { sizeBytes: number; sha256: string; status: BackupStatus }): void {
    db.prepare('UPDATE backups_registry SET size_bytes = ?, sha256 = ?, status = ? WHERE id = ?').run(
      fields.sizeBytes,
      fields.sha256,
      fields.status,
      id,
    );
  }

  SetStatus(db: Db, id: string, status: BackupStatus, detail: string | null): void {
    db.prepare('UPDATE backups_registry SET status = ?, detail = ? WHERE id = ?').run(status, detail, id);
  }

  FindById(id: string): BackupRegistryEntry | undefined {
    return this.db.prepare(`SELECT ${SELECT_COLUMNS} FROM backups_registry WHERE id = ?`).get(id) as
      BackupRegistryEntry | undefined;
  }

  FindBackupByFileName(fileName: string): BackupRegistryEntry | undefined {
    return this.db
      .prepare(
        `SELECT ${SELECT_COLUMNS} FROM backups_registry
         WHERE file_name = ? AND kind = 'backup' AND status IN ('completed','verified')
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(fileName) as BackupRegistryEntry | undefined;
  }

  List(limit: number): BackupRegistryEntry[] {
    return this.db
      .prepare(`SELECT ${SELECT_COLUMNS} FROM backups_registry ORDER BY created_at DESC, rowid DESC LIMIT ?`)
      .all(limit) as BackupRegistryEntry[];
  }
}
