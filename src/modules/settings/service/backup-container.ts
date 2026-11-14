import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Db } from '../../../shared/db';
import type { AuditPort } from '../../../shared/contracts';
import type { BackupManifest, OpenedBackup } from '../types/backup-types';

const manifestSchema = z.strictObject({
  format: z.literal('CMSBK1'),
  createdAt: z.string().min(1),
  appVersion: z.string().min(1),
  schemaVersions: z.record(z.string(), z.number().int().min(0)),
  dbSha256: z.string().regex(/^[0-9a-f]{64}$/),
  dbBytes: z.number().int().min(0),
  auditHeadHash: z.string().nullable(),
  keyIncluded: z.boolean(),
});

export function Sha256Hex(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * Container (before gzip + encryption): uint32 manifest length | manifest JSON | uint32 key length |
 * master key file bytes (may be 0) | SQLite snapshot bytes.
 */
export function BuildContainer(manifest: BackupManifest, keyBytes: Buffer | null, dbBytes: Buffer): Buffer {
  const manifestBytes = Buffer.from(JSON.stringify(manifest), 'utf8');
  const key = keyBytes ?? Buffer.alloc(0);
  return Buffer.concat([
    Uint32Bytes(manifestBytes.length),
    manifestBytes,
    Uint32Bytes(key.length),
    key,
    dbBytes,
  ]);
}

function Uint32Bytes(value: number): Buffer {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
}

export function ParseContainer(container: Buffer): OpenedBackup {
  try {
    const manifestLength = container.readUInt32BE(0);
    const manifestEnd = 4 + manifestLength;
    const manifest = manifestSchema.parse(JSON.parse(container.subarray(4, manifestEnd).toString('utf8')));
    const keyLength = container.readUInt32BE(manifestEnd);
    const keyEnd = manifestEnd + 4 + keyLength;
    const keyBytes = keyLength > 0 ? Buffer.from(container.subarray(manifestEnd + 4, keyEnd)) : null;
    return { manifest, keyBytes, dbBytes: Buffer.from(container.subarray(keyEnd)) };
  } catch {
    throw new Error('Backup content is malformed.');
  }
}

/** Highest applied migration version per module (from `schema_migrations`). */
export function CollectSchemaVersions(db: Db): Record<string, number> {
  const rows = db
    .prepare('SELECT module, MAX(version) AS version FROM schema_migrations GROUP BY module')
    .all() as Array<{
    module: string;
    version: number;
  }>;
  return Object.fromEntries(rows.map((row) => [row.module, row.version]));
}

/** Optional capability of the audit port: AUD may expose the chain head hash for anchoring. */
export function ReadAuditHeadHash(audit: AuditPort): string | null {
  const candidate = audit as AuditPort & { GetHeadHash?: () => string | null };
  if (typeof candidate.GetHeadHash !== 'function') return null;
  try {
    return candidate.GetHeadHash() ?? null;
  } catch {
    return null;
  }
}

export function SameSchemaVersions(a: Record<string, number>, b: Record<string, number>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}
