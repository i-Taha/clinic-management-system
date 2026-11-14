import { describe, expect, it } from 'vitest';
import { HeadHash, VerifyChain } from '../index';
import { GENESIS_HASH } from '../service/hash-chain';
import {
  ADMIN_PERMISSIONS,
  BuildAuditApp,
  CreateHarness,
  CreateSession,
  Get,
  TamperColumn,
  TamperWithTriggersOff,
} from './helpers/audit-test-kit';

function Key(harness: ReturnType<typeof CreateHarness>): Buffer {
  return harness.ctx.crypto.keys.auditChainKey;
}

describe('US-AUD-003 chain verification', () => {
  it('empty log is valid with zero entries (TC-AUD-011 / AC-AUD-003-3)', () => {
    const harness = CreateHarness();
    expect(VerifyChain(harness.db, Key(harness))).toEqual({ ok: true, checked: 0 });
    expect(HeadHash(harness.db)).toBe(GENESIS_HASH);
  });

  it('single-row log is valid', () => {
    const harness = CreateHarness();
    harness.Seed(1);
    expect(VerifyChain(harness.db, Key(harness))).toEqual({ ok: true, checked: 1 });
  });

  it('untouched log passes with the number of entries checked (TC-AUD-009)', () => {
    const harness = CreateHarness();
    harness.Seed(2500);
    expect(VerifyChain(harness.db, Key(harness))).toEqual({ ok: true, checked: 2500 });
  });

  it('detects a modified column and reports the FIRST bad seq (TC-AUD-010)', () => {
    const harness = CreateHarness();
    harness.Seed(10);
    TamperColumn(harness.db, 7, 'summary', 'edited');
    TamperColumn(harness.db, 9, 'action', 'edited');
    const result = VerifyChain(harness.db, Key(harness));
    expect(result).toMatchObject({ ok: false, firstBadSeq: 7, checked: 6, reason: 'row_hash_mismatch' });
    expect(result.firstBadId).toBeTruthy();
  });

  it('detects a forged row hash recomputed with the WRONG key', () => {
    const harness = CreateHarness();
    harness.Seed(3);
    TamperWithTriggersOff(harness.db, (db) =>
      db.prepare('UPDATE audit_log SET row_hash = ? WHERE seq = 2').run('a'.repeat(64)),
    );
    expect(VerifyChain(harness.db, Key(harness))).toMatchObject({ ok: false, firstBadSeq: 2 });
  });

  it('detects a deleted middle row (prev_hash break)', () => {
    const harness = CreateHarness();
    harness.Seed(6);
    TamperWithTriggersOff(harness.db, (db) => db.prepare('DELETE FROM audit_log WHERE seq = 3').run());
    expect(VerifyChain(harness.db, Key(harness))).toMatchObject({
      ok: false,
      firstBadSeq: 4,
      reason: 'prev_hash_mismatch',
    });
  });

  it('detects a deleted first row', () => {
    const harness = CreateHarness();
    harness.Seed(3);
    TamperWithTriggersOff(harness.db, (db) => db.prepare('DELETE FROM audit_log WHERE seq = 1').run());
    expect(VerifyChain(harness.db, Key(harness))).toMatchObject({ ok: false, firstBadSeq: 2 });
  });

  it('verifies a sub-range and finds tampering only inside it', () => {
    const harness = CreateHarness();
    harness.Seed(10);
    TamperColumn(harness.db, 9, 'summary', 'edited');
    expect(VerifyChain(harness.db, Key(harness), { fromSeq: 2, toSeq: 8 })).toEqual({ ok: true, checked: 7 });
    expect(VerifyChain(harness.db, Key(harness), { fromSeq: 5 })).toMatchObject({
      ok: false,
      firstBadSeq: 9,
    });
  });

  it('does not verify with a different key', () => {
    const harness = CreateHarness();
    harness.Seed(2);
    expect(VerifyChain(harness.db, Buffer.alloc(32, 3))).toMatchObject({ ok: false, firstBadSeq: 1 });
  });
});

describe('US-AUD-003 verify API, event and banner', () => {
  it('GET /audit/verify on a clean log returns ok and records the run (AC-AUD-003-1)', async () => {
    const harness = CreateHarness();
    harness.Seed(4);
    const app = BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS));
    const res = await Get(app, '/audit/verify');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ ok: true, checked: 4 });
    expect(harness.published).toHaveLength(0);
    const row = harness.db
      .prepare("SELECT outcome, summary FROM audit_log WHERE action = 'audit.verify'")
      .get();
    expect(row).toMatchObject({ outcome: 'success', summary: 'chain valid checked=4' });
  });

  it('tampered log: reports first bad seq, publishes AuditIntegrityFailed, banner shows failed (AC-AUD-003-2)', async () => {
    const harness = CreateHarness();
    harness.Seed(5);
    TamperColumn(harness.db, 3, 'summary', 'edited');
    const app = BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS));
    const res = await Get(app, '/audit/verify');
    expect(res.body.data).toMatchObject({ ok: false, firstBadSeq: 3, checked: 2 });
    expect(harness.published).toEqual([{ name: 'AuditIntegrityFailed', payload: { firstBadSeq: 3 } }]);
    const status = await Get(app, '/audit/integrity-status');
    expect(status.body.data).toMatchObject({ state: 'failed', firstBadSeq: 3, lastChecked: 2 });
  });

  it('banner state persists in the audit log: unknown before, ok after a clean full run, partial runs ignored', async () => {
    const harness = CreateHarness();
    harness.Seed(3);
    const app = BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS));
    expect((await Get(app, '/audit/integrity-status')).body.data.state).toBe('unknown');
    await Get(app, '/audit/verify');
    const status = (await Get(app, '/audit/integrity-status')).body.data;
    expect(status).toMatchObject({ state: 'ok', lastChecked: 3, firstBadSeq: null });
    expect(status.headHash).toMatch(/^[0-9a-f]{64}$/);
    expect(status.totalEntries).toBeGreaterThanOrEqual(4);
    TamperColumn(harness.db, 2, 'summary', 'edited');
    await Get(app, '/audit/verify?fromSeq=3&toSeq=3');
    expect((await Get(app, '/audit/integrity-status')).body.data.state).toBe('ok');
  });

  it('rejects an inverted range with a field error', async () => {
    const app = BuildAuditApp(CreateHarness(), CreateSession(ADMIN_PERMISSIONS));
    const res = await Get(app, '/audit/verify?fromSeq=5&toSeq=2');
    expect(res.status).toBe(400);
    expect(res.body.error.fieldErrors['query.toSeq']).toBeDefined();
  });
});
