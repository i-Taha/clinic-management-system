import Database from 'better-sqlite3';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuickCheck } from '../../../shared/db';
import { BuildContainer, CollectSchemaVersions, Sha256Hex } from '../service/backup-container';
import { DeriveBackupKey, SealBackup } from '../service/backup-crypto';
import {
  BackupPath,
  CountRows,
  CreateBackupViaApi,
  DecryptPatientLastName,
  FlipByte,
  GetCounter,
  InsertAuditRow,
  InsertEncryptedPatient,
  SetCounter,
} from './helpers/data-helpers';
import { CreateHarness, MASTER_KEY_BYTES, PASSPHRASE, type Harness } from './helpers/harness';

let harness: Harness;
beforeEach(() => {
  harness = CreateHarness();
});
afterEach(() => harness.Cleanup());

const restore = (fileName: string, passphrase = PASSPHRASE, confirm = 'RESTORE') =>
  harness.Agent().post('/backups/restore').send({ fileName, passphrase, confirm });

const TriggerNames = (): string[] =>
  (
    harness.db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' ORDER BY name").all() as Array<{
      name: string;
    }>
  ).map((row) => row.name);

/** State A: counter 5, patient A, one audit row. Backs up, then moves to state B. */
async function BackupThenChange(): Promise<{ fileName: string; id: string }> {
  SetCounter(harness, 'mrn', 5);
  InsertEncryptedPatient(harness, 'pat-A', 'Alphaone');
  InsertAuditRow(harness, 'audit-1');
  await harness.Agent().put('/settings').send({ 'clinic.name': 'Clinic Before' });
  const created = await CreateBackupViaApi(harness);
  SetCounter(harness, 'mrn', 99);
  InsertEncryptedPatient(harness, 'pat-B', 'Betatwo');
  InsertAuditRow(harness, 'audit-2');
  await harness.Agent().put('/settings').send({ 'clinic.name': 'Clinic After' });
  return created;
}

describe('US-SET-004 restore (AC-SET-004-1)', () => {
  it('returns the data to the backup state, keeps encrypted PHI readable and the DB healthy (TC-SET-009)', async () => {
    const created = await BackupThenChange();
    const res = await restore(created.fileName);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      restoredFrom: created.fileName,
      restartRequired: false,
      keyReplaced: false,
    });
    expect(res.body.data.checks.map((check: { name: string }) => check.name)).toEqual([
      'file',
      'checksum',
      'decrypt',
      'manifest',
      'integrity',
      'schema',
      'audit',
    ]);

    expect(GetCounter(harness, 'mrn')).toBe(5);
    expect(DecryptPatientLastName(harness, 'pat-A')).toBe('Alphaone');
    expect(DecryptPatientLastName(harness, 'pat-B')).toBeNull();
    expect(CountRows(harness, 'audit_log')).toBe(1);
    expect(harness.db.pragma('integrity_check', { simple: true })).toBe('ok');
    expect(QuickCheck(harness.db)).toBe(true);
    expect(harness.db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(harness.db.pragma('foreign_key_check')).toEqual([]);
  });

  it('refreshes cached settings so the restored values take effect immediately', async () => {
    const created = await BackupThenChange();
    expect(harness.settingsPort.GetSetting('clinic.name')).toBe('Clinic After');
    await restore(created.fileName);
    expect(harness.settingsPort.GetSetting('clinic.name')).toBe('Clinic Before');
  });

  it('creates an automatic safety backup of the state before the restore, which itself verifies (TC-SET-012)', async () => {
    const created = await BackupThenChange();
    const res = await restore(created.fileName);
    const safety = res.body.data.safetyBackupFile as string;
    expect(safety).toMatch(/^pre-restore-.*\.cmsbk$/);
    expect(existsSync(BackupPath(harness, safety))).toBe(true);

    const entry = harness.db.prepare('SELECT id FROM backups_registry WHERE file_name = ?').get(safety) as {
      id: string;
    };
    const verify = await harness.Agent().post(`/backups/${entry.id}/verify`).send({ passphrase: PASSPHRASE });
    expect(verify.body.data.ok).toBe(true);
  });

  it('the safety backup restores the pre-restore state (counter 99, patient B)', async () => {
    const created = await BackupThenChange();
    const safety = (await restore(created.fileName)).body.data.safetyBackupFile as string;
    expect(GetCounter(harness, 'mrn')).toBe(5);
    const undo = await restore(safety);
    expect(undo.status).toBe(200);
    expect(GetCounter(harness, 'mrn')).toBe(99);
    expect(DecryptPatientLastName(harness, 'pat-B')).toBe('Betatwo');
  });

  it('keeps append-only triggers and AUTOINCREMENT ordering intact after the swap', async () => {
    const created = await BackupThenChange();
    const triggersBefore = TriggerNames();
    expect(triggersBefore).toContain('trg_audit_no_delete');
    await restore(created.fileName);
    expect(TriggerNames()).toEqual(triggersBefore);
    expect(() => harness.db.prepare('DELETE FROM audit_log').run()).toThrow(/append-only/);
    expect(() => harness.db.prepare('DELETE FROM patients').run()).toThrow(/cannot be deleted/);
    InsertAuditRow(harness, 'audit-3');
    const seqs = harness.db.prepare('SELECT seq FROM audit_log ORDER BY seq').all() as Array<{ seq: number }>;
    expect(seqs.map((row) => row.seq)).toEqual([1, 2]);
  });

  it('keeps the registry of backup operations and records the restore, audits it and publishes RestoreCompleted', async () => {
    const created = await BackupThenChange();
    const res = await restore(created.fileName);
    const kinds = harness.db
      .prepare('SELECT kind, status, file_name AS fileName FROM backups_registry ORDER BY created_at, rowid')
      .all();
    expect(kinds).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'backup', fileName: created.fileName }),
        expect.objectContaining({ kind: 'backup', fileName: res.body.data.safetyBackupFile }),
        expect.objectContaining({ kind: 'restore', status: 'completed', fileName: created.fileName }),
      ]),
    );
    expect(harness.audit.find((entry) => entry.action === 'backup.restore')).toMatchObject({
      outcome: 'success',
      entityType: 'backup',
    });
    expect(harness.published).toContainEqual({
      name: 'RestoreCompleted',
      payload: { backupId: res.body.data.backupId },
    });
  });

  it('leaves maintenance mode when finished', async () => {
    const created = await BackupThenChange();
    await restore(created.fileName);
    const status = await harness.Agent().get('/backups/status');
    expect(status.body.data.maintenance.active).toBe(false);
  });
});

describe('US-SET-004 rejected restores leave the live database untouched (AC-SET-004-2, -3)', () => {
  async function ExpectUntouched(): Promise<void> {
    expect(GetCounter(harness, 'mrn')).toBe(99);
    expect(DecryptPatientLastName(harness, 'pat-B')).toBe('Betatwo');
    expect(CountRows(harness, 'audit_log')).toBe(2);
    expect(readdirSync(harness.backupDir).filter((name) => name.startsWith('pre-restore'))).toEqual([]);
    expect(harness.db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(harness.published.filter((event) => event.name === 'RestoreCompleted')).toHaveLength(0);
  }

  it('a modified file fails the checksum check before anything is decrypted (TC-SET-010)', async () => {
    const created = await BackupThenChange();
    FlipByte(BackupPath(harness, created.fileName), 200);
    const res = await restore(created.fileName);
    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({
      code: 'BACKUP_CHECKSUM_FAILED',
      message: 'Backup file is damaged or has been modified.',
    });
    await ExpectUntouched();
    expect(harness.audit.find((entry) => entry.action === 'backup.restore')).toMatchObject({
      outcome: 'failure',
    });
    expect(harness.db.prepare("SELECT status FROM backups_registry WHERE kind = 'restore'").all()).toEqual([
      { status: 'failed' },
    ]);
  });

  it('a modified file that is not in the registry is still rejected by the GCM tag (TC-SET-010)', async () => {
    const created = await BackupThenChange();
    const copyName = 'foreign-copy.cmsbk';
    writeFileSync(BackupPath(harness, copyName), readFileSync(BackupPath(harness, created.fileName)));
    FlipByte(BackupPath(harness, copyName), 200);
    const res = await restore(copyName);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BACKUP_WRONG_PASSPHRASE');
    await ExpectUntouched();
  });

  it('a wrong passphrase is rejected with a clear message', async () => {
    const created = await BackupThenChange();
    const res = await restore(created.fileName, 'definitely the wrong one');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BACKUP_WRONG_PASSPHRASE');
    expect(res.body.error.message).toMatch(/passphrase/i);
    await ExpectUntouched();
  });

  it('a missing file is a 404 and a truncated or foreign file is invalid (TC-SET-010)', async () => {
    const created = await BackupThenChange();
    expect((await restore('does-not-exist.cmsbk')).status).toBe(404);
    writeFileSync(BackupPath(harness, 'tiny.cmsbk'), Buffer.from('CMSBK1'));
    expect((await restore('tiny.cmsbk')).body.error.code).toBe('BACKUP_INVALID');
    writeFileSync(BackupPath(harness, 'random.cmsbk'), Buffer.alloc(300, 7));
    expect((await restore('random.cmsbk')).body.error.code).toBe('BACKUP_INVALID');
    expect(created.id).toBeTruthy();
    await ExpectUntouched();
  });

  it('a backup from a different schema version is refused', async () => {
    const created = await BackupThenChange();
    harness.db
      .prepare(
        "INSERT INTO schema_migrations (module, version, name, applied_at, checksum) VALUES ('SET', 2, 'future', 'x', 'y')",
      )
      .run();
    const res = await restore(created.fileName);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BACKUP_SCHEMA_MISMATCH');
    await ExpectUntouched();
  });

  it('a snapshot that fails PRAGMA integrity_check is refused', async () => {
    await BackupThenChange();
    const garbage = Buffer.concat([Buffer.from('SQLite format 3\0'), Buffer.alloc(4096, 1)]);
    const container = BuildContainer(
      {
        format: 'CMSBK1',
        createdAt: '2026-11-14T10:00:00.000Z',
        appVersion: 'x',
        schemaVersions: CollectSchemaVersions(harness.db),
        dbSha256: Sha256Hex(garbage),
        dbBytes: garbage.length,
        auditHeadHash: null,
        keyIncluded: false,
      },
      null,
      garbage,
    );
    writeFileSync(
      BackupPath(harness, 'corrupt.cmsbk'),
      SealBackup(await DeriveBackupKey(PASSPHRASE, 1000), container),
    );
    const res = await restore('corrupt.cmsbk');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BACKUP_INTEGRITY_FAILED');
    await ExpectUntouched();
  });

  it('a manifest that does not match the database bytes is refused', async () => {
    await BackupThenChange();
    const bytes = harness.db.serialize();
    const container = BuildContainer(
      {
        format: 'CMSBK1',
        createdAt: 'x',
        appVersion: 'x',
        schemaVersions: CollectSchemaVersions(harness.db),
        dbSha256: '0'.repeat(64),
        dbBytes: bytes.length,
        auditHeadHash: null,
        keyIncluded: false,
      },
      null,
      bytes,
    );
    writeFileSync(
      BackupPath(harness, 'mismatch.cmsbk'),
      SealBackup(await DeriveBackupKey(PASSPHRASE, 1000), container),
    );
    expect((await restore('mismatch.cmsbk')).body.error.code).toBe('BACKUP_INVALID');
    await ExpectUntouched();
  });

  /** Crafts a sealed backup of the live DB state; `tamper` may alter the copy before it is sealed. */
  async function CraftBackup(
    name: string,
    options: { tamper?: (copy: Database.Database) => void; headHash?: string | null },
  ): Promise<string> {
    const copyPath = join(harness.dir, `${name}.db`);
    writeFileSync(copyPath, harness.db.serialize());
    const copy = new Database(copyPath);
    copy.pragma('journal_mode = DELETE');
    options.tamper?.(copy);
    const head = copy.prepare('SELECT row_hash AS h FROM audit_log ORDER BY seq DESC LIMIT 1').get() as
      | { h: string }
      | undefined;
    copy.close();
    const bytes = readFileSync(copyPath);
    const container = BuildContainer(
      {
        format: 'CMSBK1',
        createdAt: '2026-11-14T10:00:00.000Z',
        appVersion: 'x',
        schemaVersions: CollectSchemaVersions(harness.db),
        dbSha256: Sha256Hex(bytes),
        dbBytes: bytes.length,
        auditHeadHash: options.headHash === undefined ? (head?.h ?? null) : options.headHash,
        keyIncluded: true,
      },
      Buffer.from(MASTER_KEY_BYTES.toString('base64'), 'utf8'),
      bytes,
    );
    writeFileSync(BackupPath(harness, name), SealBackup(await DeriveBackupKey(PASSPHRASE, 1000), container));
    return name;
  }

  it('refuses a backup whose audit chain was altered (F-03) and keeps the live data', async () => {
    await BackupThenChange();
    const name = await CraftBackup('forged-audit.cmsbk', {
      tamper: (copy) => {
        copy.exec('DROP TRIGGER trg_audit_no_update');
        copy.exec("UPDATE audit_log SET action = 'forged.action' WHERE id = 'audit-1'");
      },
    });
    const res = await restore(name);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BACKUP_AUDIT_CHAIN_FAILED');
    await ExpectUntouched();
  });

  it('refuses a backup whose audit head hash differs from the manifest (truncated chain, F-03)', async () => {
    await BackupThenChange();
    const name = await CraftBackup('truncated-audit.cmsbk', {
      tamper: (copy) => {
        copy.exec('DROP TRIGGER trg_audit_no_delete');
        copy.exec("DELETE FROM audit_log WHERE id = 'audit-2'");
      },
      headHash: 'a'.repeat(64),
    });
    const res = await restore(name);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BACKUP_AUDIT_CHAIN_FAILED');
    await ExpectUntouched();
  });

  it('refuses a backup whose manifest carries no head hash while the log has rows (F-03)', async () => {
    await BackupThenChange();
    const name = await CraftBackup('no-head.cmsbk', { headHash: null });
    expect((await restore(name)).body.error.code).toBe('BACKUP_AUDIT_CHAIN_FAILED');
    await ExpectUntouched();
  });

  it('accepts a valid crafted backup, keeps the safety backup and warns about rows that will be lost (F-03)', async () => {
    await BackupThenChange();
    const name = await CraftBackup('valid.cmsbk', {
      tamper: (copy) => {
        copy.exec('DROP TRIGGER trg_audit_no_delete');
        copy.exec("DELETE FROM audit_log WHERE id = 'audit-2'");
      },
    });
    const res = await restore(name);
    expect(res.status).toBe(200);
    expect(res.body.data.warnings.join(' ')).toMatch(/audit rows written after the backup/);
    expect(readdirSync(harness.backupDir).some((file) => file.startsWith('pre-restore'))).toBe(true);
  });

  it('a failure inside the swap (foreign-key violation) rolls back completely, including trigger changes', async () => {
    await BackupThenChange();
    const triggersBefore = TriggerNames();
    const snapshotPath = join(harness.dir, 'bad-snapshot.db');
    writeFileSync(snapshotPath, harness.db.serialize());
    const bad = new Database(snapshotPath);
    bad.pragma('foreign_keys = OFF');
    bad
      .prepare(
        "INSERT INTO settings (key, value, value_type, updated_by, updated_at) VALUES ('clinic.phone', '1', 'string', 'ghost-user', 'x')",
      )
      .run();
    bad.pragma('journal_mode = DELETE');
    bad.close();
    const dbBytes = readFileSync(snapshotPath);
    const container = BuildContainer(
      {
        format: 'CMSBK1',
        createdAt: 'x',
        appVersion: 'x',
        schemaVersions: CollectSchemaVersions(harness.db),
        dbSha256: Sha256Hex(dbBytes),
        dbBytes: dbBytes.length,
        auditHeadHash: (
          harness.db.prepare('SELECT row_hash AS h FROM audit_log ORDER BY seq DESC LIMIT 1').get() as {
            h: string;
          }
        ).h,
        keyIncluded: false,
      },
      null,
      dbBytes,
    );
    writeFileSync(
      BackupPath(harness, 'fk-violation.cmsbk'),
      SealBackup(await DeriveBackupKey(PASSPHRASE, 1000), container),
    );

    const res = await restore('fk-violation.cmsbk');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('RESTORE_FAILED');
    expect(res.body.error.message).toMatch(/not been changed/);
    expect(GetCounter(harness, 'mrn')).toBe(99);
    expect(TriggerNames()).toEqual(triggersBefore);
    expect(harness.db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(harness.db.prepare('PRAGMA database_list').all()).toHaveLength(1);
    expect(harness.published.filter((event) => event.name === 'RestoreCompleted')).toHaveLength(0);
    expect(harness.audit.at(-1)).toMatchObject({ action: 'backup.restore', outcome: 'failure' });
  });

  it('requires the exact confirmation word and a plain file name (no path traversal)', async () => {
    const created = await BackupThenChange();
    expect((await restore(created.fileName, PASSPHRASE, 'restore')).status).toBe(400);
    expect((await restore(created.fileName, PASSPHRASE, '')).status).toBe(400);
    for (const name of [
      '..\\evil.cmsbk',
      '../evil.cmsbk',
      'C:\\x\\evil.cmsbk',
      'evil.db',
      '/abs/evil.cmsbk',
    ]) {
      expect((await restore(name)).status).toBe(400);
    }
    await ExpectUntouched();
  });
});

describe('US-SET-004 restoring onto a machine with a different key', () => {
  it('replaces the master key file, keeps the previous one and asks for a restart', async () => {
    SetCounter(harness, 'mrn', 1);
    const created = await CreateBackupViaApi(harness);
    const keyPath = join(harness.keysDir, 'master.key');
    writeFileSync(keyPath, Buffer.alloc(32, 1).toString('base64'));

    const res = await restore(created.fileName);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ restartRequired: true, keyReplaced: true });
    expect(readFileSync(keyPath, 'utf8')).toBe(MASTER_KEY_BYTES.toString('base64'));
    const kept = readdirSync(harness.keysDir).filter((name) => name.includes('pre-restore'));
    expect(kept).toHaveLength(1);
    expect(readFileSync(join(harness.keysDir, kept[0] as string), 'utf8')).toBe(
      Buffer.alloc(32, 1).toString('base64'),
    );
    expect(existsSync(`${keyPath}.restore-staged`)).toBe(false);
  });

  it('does not touch the key file when it is identical', async () => {
    const created = await CreateBackupViaApi(harness);
    await restore(created.fileName);
    expect(readdirSync(harness.keysDir)).toEqual(['master.key']);
  });
});

describe('concurrent operations', () => {
  it('a second restore started while one is running is refused with 409', async () => {
    harness.Cleanup();
    harness = CreateHarness({ configOverrides: { pbkdf2Iterations: 300_000 } });
    const created = await BackupThenChange();
    const [first, second] = await Promise.all([restore(created.fileName), restore(created.fileName)]);
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 409]);
    const loser = first.status === 409 ? first : second;
    expect(loser.body.error.code).toBe('OPERATION_IN_PROGRESS');
  });
});
