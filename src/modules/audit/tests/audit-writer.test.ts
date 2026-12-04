import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CanonicalizeRow, ComputeRowHash, GENESIS_HASH } from '../service/hash-chain';
import { ADMIN_PERMISSIONS, BuildAuditApp, CreateHarness, CreateSession } from './helpers/audit-test-kit';

interface RawRow {
  seq: number;
  prevHash: string;
  rowHash: string;
  userId: string | null;
  summary: string | null;
}

function AllRows(harness: ReturnType<typeof CreateHarness>): RawRow[] {
  return harness.db
    .prepare(
      'SELECT seq, prev_hash AS prevHash, row_hash AS rowHash, user_id AS userId, summary FROM audit_log ORDER BY seq',
    )
    .all() as RawRow[];
}

describe('US-AUD-001 audit writer (hash chain)', () => {
  it('first row uses 64 zeros as prev_hash and a 64-hex HMAC', () => {
    const harness = CreateHarness();
    harness.Seed(1);
    const [row] = AllRows(harness);
    expect(row?.prevHash).toBe(GENESIS_HASH);
    expect(row?.rowHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('chains every row to the previous row hash', () => {
    const harness = CreateHarness();
    harness.Seed(5);
    const rows = AllRows(harness);
    for (let index = 1; index < rows.length; index += 1) {
      expect(rows[index]?.prevHash).toBe(rows[index - 1]?.rowHash);
    }
  });

  it('uses HMAC with the audit key (recomputation matches; a different key does not)', () => {
    const harness = CreateHarness();
    harness.module.provides?.audit?.Record({
      action: 'auth.login.failed',
      outcome: 'failure',
      username: 'x',
    });
    const stored = harness.db
      .prepare('SELECT id, occurred_at AS occurredAt, row_hash AS rowHash FROM audit_log')
      .get() as Record<string, string>;
    const fields = {
      id: stored.id as string,
      occurredAt: stored.occurredAt as string,
      userId: null,
      username: 'x',
      roleId: null,
      action: 'auth.login.failed',
      entityType: null,
      entityId: null,
      outcome: 'failure' as const,
      summary: null,
      reason: null,
      sourceIp: null,
      breakGlassId: null,
    };
    expect(ComputeRowHash(harness.ctx.crypto.keys.auditChainKey, GENESIS_HASH, fields)).toBe(stored.rowHash);
    expect(ComputeRowHash(Buffer.alloc(32, 1), GENESIS_HASH, fields)).not.toBe(stored.rowHash);
  });

  it('canonical JSON has fixed key order and nulls for absent values', () => {
    const text = CanonicalizeRow({
      id: 'a',
      occurredAt: 't',
      userId: null,
      username: null,
      roleId: null,
      action: 'x',
      entityType: null,
      entityId: null,
      outcome: 'success',
      summary: null,
      reason: null,
      sourceIp: null,
      breakGlassId: null,
    });
    expect(text.startsWith('{"id":"a","occurredAt":"t","userId":null')).toBe(true);
    expect(text).not.toContain(' ');
  });

  it('writes inside the caller transaction: rollback leaves no orphan audit row and no chain gap', () => {
    const harness = CreateHarness();
    harness.Seed(1);
    expect(() =>
      harness.ctx.WithTransaction((tx) => {
        harness.module.provides?.audit?.Record({ action: 'patient.update', outcome: 'success' }, tx);
        throw new Error('business failure');
      }),
    ).toThrow('business failure');
    expect(AllRows(harness)).toHaveLength(1);
    harness.Seed(1);
    const rows = AllRows(harness);
    expect(rows[1]?.prevHash).toBe(rows[0]?.rowHash);
  });

  it('commits the audit row together with the caller transaction', () => {
    const harness = CreateHarness();
    harness.ctx.WithTransaction((tx) => {
      harness.module.provides?.audit?.Record({ action: 'patient.update', outcome: 'success' }, tx);
    });
    expect(AllRows(harness)).toHaveLength(1);
  });

  it('fails closed: a write error propagates to the caller (BR-AUD-07) (TC-AUD-015)', () => {
    const harness = CreateHarness();
    expect(() =>
      harness.module.provides?.audit?.Record({ action: 'x', outcome: 'bogus' as unknown as 'success' }),
    ).toThrow();
    expect(() => harness.module.provides?.audit?.Record({ action: '  ', outcome: 'success' })).toThrow(
      /requires an action/,
    );
    expect(AllRows(harness)).toHaveLength(0);
  });

  it('serialises interleaved writes into one unbroken chain', () => {
    const harness = CreateHarness();
    const audit = harness.module.provides?.audit;
    for (let index = 0; index < 20; index += 1) {
      harness.ctx.WithTransaction((tx) => audit?.Record({ action: `a.${index}`, outcome: 'success' }, tx));
      audit?.Record({ action: `b.${index}`, outcome: 'success' });
    }
    const rows = AllRows(harness);
    expect(rows).toHaveLength(40);
    rows.slice(1).forEach((row, index) => expect(row.prevHash).toBe(rows[index]?.rowHash));
  });

  it('clips over-long text and stores only given fields', () => {
    const harness = CreateHarness();
    harness.module.provides?.audit?.Record({ action: 'x', outcome: 'success', summary: 's'.repeat(900) });
    expect(AllRows(harness)[0]?.summary).toHaveLength(500);
  });

  it('blocks UPDATE and DELETE with the append-only triggers (TC-AUD-004, AC-AUD-001-5)', () => {
    const harness = CreateHarness();
    harness.Seed(2);
    expect(() => harness.db.prepare("UPDATE audit_log SET summary = 'x' WHERE seq = 1").run()).toThrow(
      /append-only/,
    );
    expect(() => harness.db.prepare('DELETE FROM audit_log WHERE seq = 1').run()).toThrow(/append-only/);
    expect(AllRows(harness)).toHaveLength(2);
  });

  it('exposes no update or delete API route (TC-AUD-004)', async () => {
    const harness = CreateHarness();
    const app = BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS));
    for (const method of ['put', 'delete', 'patch', 'post'] as const) {
      const res = await request(app)[method]('/api/v1/audit');
      expect(res.status).toBe(404);
    }
  });
});
