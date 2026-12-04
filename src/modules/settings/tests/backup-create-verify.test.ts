import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OpenBackupFile } from '../service/backup-crypto';
import { CollectSchemaVersions, ParseContainer, Sha256Hex } from '../service/backup-container';
import { ScanFileForCanaries } from '../service/plaintext-scan';
import {
  BackupPath,
  CreateBackupViaApi,
  FlipByte,
  InsertAuditRow,
  InsertEncryptedPatient,
} from './helpers/data-helpers';
import { CreateHarness, MASTER_KEY_BYTES, PASSPHRASE, type Harness } from './helpers/harness';

let harness: Harness;
beforeEach(() => {
  harness = CreateHarness();
  InsertEncryptedPatient(harness, 'pat-0001', 'Zzcanarywhitfield', 'Zzcanaryfirst');
});
afterEach(() => harness.Cleanup());

describe('US-SET-003 encrypted backup (AC-SET-003-1)', () => {
  it('creates an encrypted file with a manifest and SHA-256, lists it, audits it and publishes BackupCompleted', async () => {
    const created = await CreateBackupViaApi(harness);
    const path = BackupPath(harness, created.fileName);
    expect(existsSync(path)).toBe(true);
    expect(created.fileName).toMatch(/^clinic-backup-\d{8}T\d{6}Z-[0-9a-f]{8}\.cmsbk$/);

    const bytes = readFileSync(path);
    expect(created.sha256).toBe(Sha256Hex(bytes));
    expect(created.sizeBytes).toBe(bytes.length);
    expect(created.status).toBe('completed');
    expect(bytes.subarray(0, 6).toString('ascii')).toBe('CMSBK1');

    const listed = await harness.Agent().get('/backups');
    expect(listed.body.data.items[0]).toMatchObject({
      id: created.id,
      sha256: created.sha256,
      kind: 'backup',
    });
    expect(harness.audit.find((entry) => entry.action === 'backup.create')).toMatchObject({
      outcome: 'success',
      entityId: created.id,
    });
    expect(harness.published).toContainEqual({ name: 'BackupCompleted', payload: { backupId: created.id } });
  });

  it('stores a manifest with dbSha256, schema versions, app version, audit head hash (genesis for an empty log) and the key', async () => {
    const created = await CreateBackupViaApi(harness);
    const file = readFileSync(BackupPath(harness, created.fileName));
    const opened = ParseContainer(await OpenBackupFile(file, PASSPHRASE, true));
    expect(opened.manifest).toMatchObject({
      format: 'CMSBK1',
      appVersion: '0.1.0-test',
      auditHeadHash: '0'.repeat(64),
      keyIncluded: true,
    });
    expect(opened.manifest.dbSha256).toBe(Sha256Hex(opened.dbBytes));
    expect(opened.manifest.schemaVersions).toEqual(CollectSchemaVersions(harness.db));
    expect(opened.manifest.schemaVersions.SET).toBe(1);
    expect(opened.keyBytes?.toString('utf8')).toBe(MASTER_KEY_BYTES.toString('base64'));
    expect(opened.dbBytes.subarray(0, 15).toString('ascii')).toBe('SQLite format 3');
  });

  it('records the head hash of the snapshot chain in the manifest', async () => {
    InsertAuditRow(harness, 'audit-1');
    InsertAuditRow(harness, 'audit-2');
    const created = await CreateBackupViaApi(harness);
    const opened = ParseContainer(
      await OpenBackupFile(readFileSync(BackupPath(harness, created.fileName)), PASSPHRASE, true),
    );
    const head = harness.db.prepare('SELECT row_hash AS h FROM audit_log ORDER BY seq DESC LIMIT 1').get() as {
      h: string;
    };
    expect(opened.manifest.auditHeadHash).toBe(head.h);
  });

  it('writes only to the configured backup directory and leaves no temp files', async () => {
    await CreateBackupViaApi(harness);
    const files = readdirSync(harness.backupDir);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/\.cmsbk$/);
  });

  it('honours the backup.directory setting', async () => {
    const custom = join(harness.dir, 'custom-folder');
    await harness.Agent().put('/settings').send({ 'backup.directory': custom });
    const created = await CreateBackupViaApi(harness);
    expect(existsSync(join(custom, created.fileName))).toBe(true);
  });

  it('requires a passphrase of at least 12 characters and rejects extra fields', async () => {
    expect((await harness.Agent().post('/backups').send({ passphrase: 'short' })).status).toBe(400);
    expect((await harness.Agent().post('/backups').send({})).status).toBe(400);
    expect(
      (await harness.Agent().post('/backups').send({ passphrase: PASSPHRASE, path: 'C:\\x' })).status,
    ).toBe(400);
  });
});

describe('US-SET-003 security: no plaintext in the backup (AC-SET-003-3)', () => {
  it('a synthetic patient name and the SQLite header are not readable in the backup file (TC-SET-008)', async () => {
    const created = await CreateBackupViaApi(harness);
    const path = BackupPath(harness, created.fileName);
    const bytes = readFileSync(path);
    expect(bytes.includes(Buffer.from('SQLite format 3'))).toBe(false);
    expect(
      ScanFileForCanaries(path, ['Zzcanarywhitfield', 'Zzcanaryfirst', 'patients', 'CREATE TABLE']),
    ).toEqual([]);
  });

  it('the passphrase is never stored or logged: not in the registry or audit', async () => {
    const created = await CreateBackupViaApi(harness);
    const registry = JSON.stringify(harness.db.prepare('SELECT * FROM backups_registry').all());
    expect(registry).not.toContain(PASSPHRASE);
    expect(JSON.stringify(harness.audit)).not.toContain(PASSPHRASE);
    expect(JSON.stringify(created)).not.toContain(PASSPHRASE);
  });
});

describe('US-SET-003 unavailable folder (AC-SET-003-2)', () => {
  it('returns a clear error, leaves no file and records a failed registry row and a failure audit (TC-SET-007)', async () => {
    const blocker = join(harness.dir, 'blocker');
    writeFileSync(blocker, 'i am a file, not a folder');
    await harness
      .Agent()
      .put('/settings')
      .send({ 'backup.directory': join(blocker, 'sub') });

    const res = await harness.Agent().post('/backups').send({ passphrase: PASSPHRASE });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({
      code: 'BACKUP_FOLDER_UNAVAILABLE',
      message: 'The backup folder is not available.',
    });
    expect(existsSync(join(blocker, 'sub'))).toBe(false);
    expect(harness.db.prepare("SELECT status FROM backups_registry WHERE kind = 'backup'").all()).toEqual([
      { status: 'failed' },
    ]);
    expect(harness.audit.find((entry) => entry.action === 'backup.create')).toMatchObject({
      outcome: 'failure',
    });
    expect(harness.published.filter((event) => event.name === 'BackupCompleted')).toHaveLength(0);

    expect((await harness.Agent().get('/settings')).status).toBe(200);
  });
});

describe('verify endpoint', () => {
  it('verifies a good backup, marks it verified and returns every check', async () => {
    const created = await CreateBackupViaApi(harness);
    const res = await harness.Agent().post(`/backups/${created.id}/verify`).send({ passphrase: PASSPHRASE });
    expect(res.status).toBe(200);
    expect(res.body.data.ok).toBe(true);
    expect(res.body.data.checks.map((check: { name: string }) => check.name)).toEqual([
      'file',
      'checksum',
      'decrypt',
      'manifest',
      'integrity',
      'schema',
      'audit',
    ]);
    expect((await harness.Agent().get('/backups')).body.data.items[0].status).toBe('verified');
  });

  it('reports a wrong passphrase as a failed decrypt check', async () => {
    const created = await CreateBackupViaApi(harness);
    const res = await harness
      .Agent()
      .post(`/backups/${created.id}/verify`)
      .send({ passphrase: 'not the passphrase!' });
    expect(res.status).toBe(200);
    expect(res.body.data.ok).toBe(false);
    expect(res.body.data.checks.at(-1)).toMatchObject({ name: 'decrypt', ok: false });
    expect(harness.audit.at(-1)).toMatchObject({ action: 'backup.verify', outcome: 'failure' });
  });

  it('detects a file modified after creation by its registry checksum', async () => {
    const created = await CreateBackupViaApi(harness);
    FlipByte(BackupPath(harness, created.fileName), 100);
    const res = await harness.Agent().post(`/backups/${created.id}/verify`).send({ passphrase: PASSPHRASE });
    expect(res.body.data.ok).toBe(false);
    expect(res.body.data.checks.at(-1)).toMatchObject({ name: 'checksum', ok: false });
  });

  it('reports a deleted file and returns 404 for unknown ids', async () => {
    const created = await CreateBackupViaApi(harness);
    writeFileSync(BackupPath(harness, created.fileName), '');
    const gone = await harness.Agent().post(`/backups/${created.id}/verify`).send({ passphrase: PASSPHRASE });
    expect(gone.body.data.ok).toBe(false);
    const missing = await harness
      .Agent()
      .post('/backups/11111111-1111-4111-8111-111111111111/verify')
      .send({ passphrase: PASSPHRASE });
    expect(missing.status).toBe(404);
    expect(
      (await harness.Agent().post('/backups/not-a-uuid/verify').send({ passphrase: PASSPHRASE })).status,
    ).toBe(400);
  });
});
