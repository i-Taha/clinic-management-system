import { createHmac, timingSafeEqual } from 'node:crypto';
import type { AuditHashedFields } from '../types/audit-types';

/** prev_hash of the very first row (64 hex zeros, data-model). */
export const GENESIS_HASH = '0'.repeat(64);

const HASHED_FIELD_ORDER: ReadonlyArray<keyof AuditHashedFields> = [
  'id',
  'occurredAt',
  'userId',
  'username',
  'roleId',
  'action',
  'entityType',
  'entityId',
  'outcome',
  'summary',
  'reason',
  'sourceIp',
  'breakGlassId',
];

/**
 * Canonical JSON of a row: fixed key order, absent values as null, no whitespace.
 * Stable across runtimes so the chain can be re-verified after restore or upgrade.
 */
export function CanonicalizeRow(fields: AuditHashedFields): string {
  const ordered: Record<string, string | null> = {};
  for (const key of HASHED_FIELD_ORDER) ordered[key] = fields[key] ?? null;
  return JSON.stringify(ordered);
}

/** HMAC-SHA256(auditKey, prevHash || canonical(row)) as lowercase hex. */
export function ComputeRowHash(auditKey: Buffer, prevHash: string, fields: AuditHashedFields): string {
  return createHmac('sha256', auditKey).update(prevHash).update(CanonicalizeRow(fields)).digest('hex');
}

export function HashesEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
