import { describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import { EXPORT_COLUMNS, EscapeCsvCell } from '../service/csv';
import {
  ADMIN_PERMISSIONS,
  BuildAuditApp,
  CreateHarness,
  CreateSession,
  Get,
} from './helpers/audit-test-kit';

const ROUTES: Array<[string, string]> = [
  ['/audit', 'audit.read'],
  ['/audit/integrity-status', 'audit.read'],
  ['/audit/verify', 'audit.verify'],
  ['/audit/export?reason=Compliance%20review', 'audit.export'],
];

describe('RBAC (G-13, AC-AUD-002-2, AC-AUD-004-3)', () => {
  it('FindUnauthorizedRoutes is clean', () => {
    expect(FindUnauthorizedRoutes(CreateHarness().module.router)).toEqual([]);
  });

  it.each(ROUTES)('%s is 403 without %s and audits the denial', async (path, permission) => {
    const harness = CreateHarness();
    const others = ADMIN_PERMISSIONS.filter((entry) => entry !== permission);
    const app = BuildAuditApp(harness, CreateSession(others, { roleId: 'nurse' }));
    const res = await Get(app, path);
    expect(res.status).toBe(403);
    const rows = harness.db
      .prepare("SELECT action, outcome FROM audit_log WHERE action = 'rbac.denied'")
      .all();
    expect(rows).toHaveLength(1);
  });

  it.each(ROUTES)('%s is 401 without a session', async (path) => {
    const res = await Get(BuildAuditApp(CreateHarness(), null), path);
    expect(res.status).toBe(401);
  });
});

describe('US-AUD-002 viewer API', () => {
  it('lists newest first with 50 per page and keyset paging without gaps or duplicates (AC-AUD-002-1)', async () => {
    const harness = CreateHarness();
    harness.Seed(120);
    const app = BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS));
    const seen: number[] = [];
    let after = '';
    for (let guard = 0; guard < 10; guard += 1) {
      const res = await Get(app, `/audit?outcome=success&action=patient.read${after}`);
      expect(res.status).toBe(200);
      seen.push(...res.body.data.items.map((item: { seq: number }) => item.seq));
      if (res.body.data.nextAfter === null) break;
      after = `&after=${res.body.data.nextAfter}`;
    }
    expect(seen).toHaveLength(60);
    expect(new Set(seen).size).toBe(60);
    expect([...seen].sort((a, b) => b - a)).toEqual(seen);
  });

  it('first page holds 50 entries and a cursor', async () => {
    const harness = CreateHarness();
    harness.Seed(60);
    const res = await Get(BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS)), '/audit');
    expect(res.body.data.items).toHaveLength(50);
    expect(res.body.data.nextAfter).toBe(res.body.data.items[49].seq);
    expect(res.body.meta.pageSize).toBe(50);
  });

  it('filters by user, entity and date range', async () => {
    const harness = CreateHarness();
    harness.Seed(9);
    const app = BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS));
    const byUser = await Get(app, '/audit?userId=user-a');
    expect(byUser.body.data.items.every((row: { userId: string }) => row.userId === 'user-a')).toBe(true);
    const byEntity = await Get(app, '/audit?entityType=patient&entityId=patient-4');
    expect(byEntity.body.data.items).toHaveLength(1);
    const byDate = await Get(app, '/audit?from=2026-11-14T08:00:03.000Z&to=2026-11-14T08:00:05.000Z');
    expect(byDate.body.data.items).toHaveLength(3);
  });

  it('empty filter result is an empty list, not an error (TC-AUD-008)', async () => {
    const harness = CreateHarness();
    harness.Seed(3);
    const res = await Get(BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS)), '/audit?userId=nobody');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ items: [], nextAfter: null });
  });

  it('viewing is itself audited with filter NAMES only (AC-AUD-002-4) (TC-AUD-016)', async () => {
    const harness = CreateHarness();
    await Get(BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS)), '/audit?userId=secret-user-id');
    const row = harness.db
      .prepare("SELECT summary, user_id AS userId FROM audit_log WHERE action = 'audit.read'")
      .get() as {
      summary: string;
      userId: string;
    };
    expect(row.summary).toBe('filters=userId paged=first');
    expect(row.summary).not.toContain('secret-user-id');
    expect(row.userId).toBe('user-admin');
  });

  it('rejects unknown, malformed and out-of-range query values', async () => {
    const app = BuildAuditApp(CreateHarness(), CreateSession(ADMIN_PERMISSIONS));
    for (const query of [
      '?bogus=1',
      '?outcome=maybe',
      '?from=yesterday',
      '?limit=500',
      '?after=-3',
      '?from=2026-11-15T00:00:00Z&to=2026-11-14T00:00:00Z',
    ]) {
      const res = await Get(app, `/audit${query}`);
      expect(res.status, query).toBe(400);
    }
  });

  it('never returns more than the limit parameter', async () => {
    const harness = CreateHarness();
    harness.Seed(10);
    const res = await Get(BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS)), '/audit?limit=4');
    expect(res.body.data.items).toHaveLength(4);
    expect(res.body.data.nextAfter).not.toBeNull();
  });
});

describe('US-AUD-004 export', () => {
  it('exports CSV with a reason and audits the export with that reason (TC-AUD-012)', async () => {
    const harness = CreateHarness();
    harness.Seed(3);
    const app = BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS));
    const res = await Get(app, '/audit/export?reason=Annual%20compliance%20review');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('attachment');
    const lines = res.text.trim().split('\r\n');
    expect(lines[0]).toBe(EXPORT_COLUMNS.map((column) => column.header).join(','));
    expect(lines).toHaveLength(4);
    const audit = harness.db
      .prepare("SELECT outcome, reason, summary FROM audit_log WHERE action = 'audit.export'")
      .get();
    expect(audit).toMatchObject({
      outcome: 'success',
      reason: 'Annual compliance review',
      summary: 'rows=3 filters=none',
    });
  });

  it('is PHI-minimal: no source IP or hash columns', async () => {
    const harness = CreateHarness();
    harness.Seed(1);
    const res = await Get(
      BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS)),
      '/audit/export?reason=review',
    );
    expect(res.text).not.toMatch(/source_ip|prev_hash|row_hash/);
  });

  it('blocks an empty or missing reason with a field error (TC-AUD-014)', async () => {
    const harness = CreateHarness();
    const app = BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS));
    for (const path of ['/audit/export', '/audit/export?reason=', '/audit/export?reason=%20%20']) {
      const res = await Get(app, path);
      expect(res.status).toBe(400);
      expect(res.body.error.fieldErrors['query.reason']).toBeDefined();
    }
    expect(harness.db.prepare("SELECT 1 FROM audit_log WHERE action = 'audit.export'").get()).toBeUndefined();
  });

  it('applies the viewer filters to the export', async () => {
    const harness = CreateHarness();
    harness.Seed(6);
    const res = await Get(
      BuildAuditApp(harness, CreateSession(ADMIN_PERMISSIONS)),
      '/audit/export?reason=review&action=patient.read',
    );
    expect(res.text.trim().split('\r\n')).toHaveLength(4);
    expect(res.text).not.toContain('patient.update');
  });

  it('neutralises spreadsheet formulas and escapes quotes/commas', () => {
    expect(EscapeCsvCell('=1+1')).toBe("'=1+1");
    expect(EscapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(EscapeCsvCell('a,"b"')).toBe('"a,""b"""');
    expect(EscapeCsvCell(null)).toBe('');
    expect(EscapeCsvCell(42)).toBe('42');
  });
});
