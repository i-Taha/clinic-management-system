import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ComputeRowHash, GENESIS_HASH } from '../../../audit/service/hash-chain';
import { ADMIN_ID, PASSPHRASE, type Harness } from './harness';

/** Inserts a synthetic patient whose PHI columns are encrypted exactly like the PAT repository does. */
export function InsertEncryptedPatient(
  harness: Harness,
  id: string,
  lastName: string,
  firstName = 'Testfirst',
): void {
  const { cipher, blindIndex } = harness.ctx.crypto;
  const enc = (column: string, value: string): string => cipher.Encrypt(value, `patients.${column}.${id}`);
  harness.db
    .prepare(
      `INSERT INTO patients (id, mrn, first_name_enc, last_name_enc, birth_date_enc, sex, phone_enc,
         first_name_bidx, last_name_bidx, last_name_prefix_bidx, birth_date_bidx,
         created_at, created_by, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?, 'U', ?, ?, ?, ?, ?, '2026-01-01T00:00:00Z', ?, '2026-01-01T00:00:00Z', ?)`,
    )
    .run(
      id,
      `MRN-${id}`,
      enc('first_name_enc', firstName),
      enc('last_name_enc', lastName),
      enc('birth_date_enc', '1980-01-01'),
      enc('phone_enc', '555-0100'),
      blindIndex.Compute('first', firstName),
      blindIndex.Compute('last', lastName),
      blindIndex.ComputePrefix('last', lastName, 3),
      blindIndex.Compute('dob', '1980-01-01'),
      ADMIN_ID,
      ADMIN_ID,
    );
}

export function DecryptPatientLastName(harness: Harness, id: string): string | null {
  const row = harness.db.prepare('SELECT last_name_enc AS value FROM patients WHERE id = ?').get(id) as
    { value: string } | undefined;
  return row ? harness.ctx.crypto.cipher.Decrypt(row.value, `patients.last_name_enc.${id}`) : null;
}

export function SetCounter(harness: Harness, name: string, value: number): void {
  harness.db
    .prepare(
      'INSERT INTO counters (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value',
    )
    .run(name, value);
}

export function GetCounter(harness: Harness, name: string): number | null {
  const row = harness.db.prepare('SELECT value FROM counters WHERE name = ?').get(name) as
    { value: number } | undefined;
  return row?.value ?? null;
}

/** Appends a VALID hash-chained audit row (real HMAC with the harness key), like the AUD writer does. */
export function InsertAuditRow(harness: Harness, id: string): void {
  const head = harness.db.prepare('SELECT row_hash AS rowHash FROM audit_log ORDER BY seq DESC LIMIT 1').get() as
    { rowHash: string } | undefined;
  const prevHash = head?.rowHash ?? GENESIS_HASH;
  const fields = {
    id,
    occurredAt: '2026-01-01T00:00:00Z',
    userId: null,
    username: null,
    roleId: null,
    action: 'test.action',
    entityType: null,
    entityId: null,
    outcome: 'success' as const,
    summary: null,
    reason: null,
    sourceIp: null,
    breakGlassId: null,
  };
  const rowHash = ComputeRowHash(harness.ctx.crypto.keys.auditChainKey, prevHash, fields);
  harness.db
    .prepare(
      `INSERT INTO audit_log (id, occurred_at, action, outcome, prev_hash, row_hash)
       VALUES (?, '2026-01-01T00:00:00Z', 'test.action', 'success', ?, ?)`,
    )
    .run(id, prevHash, rowHash);
}

export function CountRows(harness: Harness, table: string): number {
  return (harness.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

export interface CreatedBackup {
  id: string;
  fileName: string;
  sha256: string;
  sizeBytes: number;
  status: string;
}

export async function CreateBackupViaApi(harness: Harness, passphrase = PASSPHRASE): Promise<CreatedBackup> {
  const res = await harness.Agent().post('/backups').send({ passphrase });
  if (res.status !== 201) throw new Error(`backup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data as CreatedBackup;
}

export function BackupPath(harness: Harness, fileName: string): string {
  return join(harness.backupDir, fileName);
}

export function FlipByte(path: string, offset: number): void {
  const bytes = readFileSync(path);
  bytes[offset] = (bytes[offset] ?? 0) ^ 0xff;
  writeFileSync(path, bytes);
}
