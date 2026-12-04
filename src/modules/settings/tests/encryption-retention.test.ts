import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CreateBackupViaApi, InsertEncryptedPatient } from './helpers/data-helpers';
import { CreateHarness, type Harness } from './helpers/harness';
import { ScanFileForCanaries } from '../index';

let harness: Harness;
beforeEach(() => {
  harness = CreateHarness();
});
afterEach(() => harness.Cleanup());

describe('US-SET-005 encryption status (AC-SET-005-1)', () => {
  it('reports the algorithm, key id and per-column counts without exposing values', async () => {
    InsertEncryptedPatient(harness, 'p1', 'Qqplainlastname');
    InsertEncryptedPatient(harness, 'p2', 'Qqsecondname');
    const res = await harness.Agent().get('/encryption/status');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      enabled: true,
      algorithm: 'AES-256-GCM',
      keyId: 'k1',
      lastRotation: null,
      healthy: true,
      valuesNotEncrypted: 0,
    });
    const lastName = res.body.data.columns.find(
      (column: { table: string; column: string }) =>
        column.table === 'patients' && column.column === 'last_name_enc',
    );
    expect(lastName).toEqual({
      table: 'patients',
      column: 'last_name_enc',
      populated: 2,
      encrypted: 2,
      notEncrypted: 0,
    });
    expect(res.body.data.columnsEncrypted).toBeGreaterThan(0);
    expect(JSON.stringify(res.body)).not.toContain('Qqplainlastname');
    expect(harness.audit.at(-1)).toMatchObject({ action: 'encryption.status.read', outcome: 'success' });
  });

  it('flags a plaintext value written into an _enc column', async () => {
    InsertEncryptedPatient(harness, 'p1', 'Encrypted');
    harness.db.prepare("UPDATE patients SET phone_enc = '555-0199' WHERE id = 'p1'").run();
    const res = await harness.Agent().get('/encryption/status');
    expect(res.body.data.healthy).toBe(false);
    expect(res.body.data.valuesNotEncrypted).toBe(1);
  });

  it('works on an empty database', async () => {
    const res = await harness.Agent().get('/encryption/status');
    expect(res.body.data.healthy).toBe(true);
    expect(res.body.data.columnsEncrypted).toBe(0);
  });
});

describe('US-SET-005 plaintext canary scan helper (AC-SET-005-1, TC-SET-013)', () => {
  it('finds no canary in the raw DB file when PHI is encrypted by the repository pattern', () => {
    InsertEncryptedPatient(harness, 'p1', 'Zzcanarylast', 'Zzcanaryfirst');
    harness.db.pragma('wal_checkpoint(TRUNCATE)');
    expect(ScanFileForCanaries(harness.dbPath, ['Zzcanarylast', 'Zzcanaryfirst'])).toEqual([]);
  });

  it('DOES find a canary when a column was stored in plaintext (the helper detects violations)', () => {
    InsertEncryptedPatient(harness, 'p1', 'Encrypted');
    harness.db.prepare("UPDATE patients SET email_enc = 'zzcanary.mail@example.com' WHERE id = 'p1'").run();
    harness.db.pragma('wal_checkpoint(TRUNCATE)');
    const findings = ScanFileForCanaries(harness.dbPath, ['zzcanary.mail@example.com']);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ canary: 'zzcanary.mail@example.com', encoding: 'utf8' });
  });

  it('also scans the -wal side file and ignores empty canaries and missing files', () => {
    InsertEncryptedPatient(harness, 'p1', 'Encrypted');
    harness.db.prepare("UPDATE patients SET notes_enc = 'zzwalcanary' WHERE id = 'p1'").run();
    expect(ScanFileForCanaries(harness.dbPath, ['zzwalcanary', ''])).toEqual(
      expect.arrayContaining([expect.objectContaining({ canary: 'zzwalcanary' })]),
    );
    expect(ScanFileForCanaries(`${harness.dbPath}.missing`, ['x'])).toEqual([]);
  });

  it('a backup file is clean even when the live DB file would reveal a plaintext value', async () => {
    InsertEncryptedPatient(harness, 'p1', 'Encrypted');
    harness.db.prepare("UPDATE patients SET notes_enc = 'zzbackupcanary' WHERE id = 'p1'").run();
    harness.db.pragma('wal_checkpoint(TRUNCATE)');
    const created = await CreateBackupViaApi(harness);
    expect(ScanFileForCanaries(harness.dbPath, ['zzbackupcanary'])).not.toEqual([]);
    expect(ScanFileForCanaries(`${harness.backupDir}/${created.fileName}`, ['zzbackupcanary'])).toEqual([]);
  });
});

describe('US-SET-006 retention review (AC-SET-006-3)', () => {
  it('without a registered data source it lists nothing and says why; no auto-delete', async () => {
    const res = await harness.Agent().get('/retention/review');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      retentionYears: 10,
      sourceAvailable: false,
      pastRetentionCount: 0,
      autoDeleteEnabled: false,
    });
    expect(res.body.data.note).toContain('retention.lastEncounterByPatient');
  });

  it('lists only patient IDs whose last encounter is older than the configured period, never deleting anything', async () => {
    const rows = [
      { patientId: 'old-1', lastEncounterAt: '2014-11-13T00:00:00.000Z' },
      { patientId: 'edge-1', lastEncounterAt: '2016-11-14T10:00:01.000Z' },
      { patientId: 'recent-1', lastEncounterAt: '2025-01-01T00:00:00.000Z' },
      { patientId: 'never-seen', lastEncounterAt: null },
    ];
    harness.Cleanup();
    harness = CreateHarness({
      reportQueries: [{ moduleCode: 'PAT', name: 'retention.lastEncounterByPatient', Execute: () => rows }],
    });
    InsertEncryptedPatient(harness, 'old-1', 'Anyname');

    const ten = await harness.Agent().get('/retention/review');
    expect(ten.body.data).toMatchObject({
      sourceAvailable: true,
      patientsConsidered: 4,
      pastRetentionCount: 1,
      pastRetentionPatientIds: ['old-1'],
    });
    expect(ten.body.data.cutoff).toBe('2016-11-14T10:00:00.000Z');

    await harness.Agent().put('/settings').send({ 'retention.yearsAfterLastEncounter': 6 });
    const six = await harness.Agent().get('/retention/review');
    expect(six.body.data.pastRetentionPatientIds).toEqual(['old-1', 'edge-1']);
    expect(six.body.data.cutoff).toBe('2020-11-14T10:00:00.000Z');

    expect(harness.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 1 });
    expect(harness.audit.at(-1)).toMatchObject({ action: 'retention.review' });
    expect(JSON.stringify(six.body)).not.toContain('Anyname');
  });

  it('ignores a malformed data source instead of failing', async () => {
    harness.Cleanup();
    harness = CreateHarness({
      reportQueries: [{ moduleCode: 'PAT', name: 'retention.lastEncounterByPatient', Execute: () => 'nope' }],
    });
    const res = await harness.Agent().get('/retention/review');
    expect(res.body.data.sourceAvailable).toBe(false);
  });

  it('caps the listed IDs at 500 and flags truncation', async () => {
    const rows = Array.from({ length: 600 }, (_, index) => ({
      patientId: `p-${index}`,
      lastEncounterAt: '2001-01-01T00:00:00.000Z',
    }));
    harness.Cleanup();
    harness = CreateHarness({
      reportQueries: [{ moduleCode: 'PAT', name: 'retention.lastEncounterByPatient', Execute: () => rows }],
    });
    const res = await harness.Agent().get('/retention/review');
    expect(res.body.data.pastRetentionCount).toBe(600);
    expect(res.body.data.pastRetentionPatientIds).toHaveLength(500);
    expect(res.body.data.truncated).toBe(true);
  });

  it('no automatic purge exists: nothing in the module deletes patient rows (AC-SET-006-3) (TC-SET-019)', async () => {
    InsertEncryptedPatient(harness, 'ancient', 'Anyname');
    await harness.Agent().get('/retention/review');
    await harness.Agent().put('/settings').send({ 'retention.yearsAfterLastEncounter': 6 });
    expect(harness.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 1 });
  });
});
