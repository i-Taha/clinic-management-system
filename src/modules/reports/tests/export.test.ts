import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { CsvCell, FormatMoney } from '../service/csv-writer';
import { MAX_EXPORT_ROWS } from '../service/export-service';
import { CreateHarness, RegisterAllQueries, RegisterBillingQueries, type Harness } from './test-harness';

let harness: Harness;
const REASON = 'Monthly compliance review';

beforeEach(() => {
  harness = CreateHarness();
  RegisterAllQueries(harness);
  RegisterBillingQueries(harness);
});

function Export(name: string, role: string, query: string) {
  return request(harness.app).get(`/api/v1/reports/${name}/export?${query}`).set('x-test-role', role);
}

describe('US-RPT-005 CSV export (G-04, BR-RPT-02)', () => {
  it('downloads a CSV and writes one audit row with the reason (AC-RPT-005-1, TC-RPT-009)', async () => {
    const response = await Export('patients', 'admin', `format=csv&from=2026-11-15&to=2026-11-16&reason=${encodeURIComponent(REASON)}`);
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.headers['content-disposition']).toBe('attachment; filename="report-patients-2026-11-16.csv"');
    expect(response.text).toContain('Day,Registered');
    expect(response.text).toContain('2026-11-16,3');
    const exported = harness.audit.filter((event) => event.action === 'report.export');
    expect(exported).toHaveLength(1);
    expect(exported[0]).toMatchObject({
      outcome: 'success',
      entityType: 'report',
      entityId: 'patients',
      reason: REASON,
      userId: 'user-admin',
      roleId: 'admin',
    });
    expect(exported[0]?.summary).toContain('rows=2');
    expect(JSON.stringify(exported[0])).not.toContain('2026-11-16,3');
  });

  it('exports money as decimals and revenue net of refunds', async () => {
    const response = await Export('revenue', 'admin', `format=csv&reason=${encodeURIComponent(REASON)}`);
    expect(response.text).toContain('2026-11-16,250.50,50.00,200.50');
  });

  it('requires a reason of at least 5 characters (400 with field message, nothing audited)', async () => {
    expect((await Export('patients', 'admin', 'format=csv')).status).toBe(400);
    const short = await Export('patients', 'admin', 'format=csv&reason=abcd');
    expect(short.status).toBe(400);
    expect(short.body.error.fieldErrors['query.reason']).toBeDefined();
    expect((await Export('patients', 'admin', `format=csv&reason=${'x'.repeat(201)}`)).status).toBe(400);
    expect((await Export('patients', 'admin', 'format=csv&reason=%20%20%20%20%20%20')).status).toBe(400);
    expect(harness.audit.filter((event) => event.action === 'report.export')).toHaveLength(0);
  });

  it('accepts a reason of exactly 5 characters and rejects other formats and unknown reports', async () => {
    expect((await Export('patients', 'admin', 'format=csv&reason=abcde')).status).toBe(200);
    expect((await Export('patients', 'admin', 'format=xlsx&reason=abcde')).status).toBe(400);
    expect((await Export('nonsense', 'admin', 'format=csv&reason=abcde')).status).toBe(400);
  });

  it.each(['doctor', 'receptionist', 'billing_clerk', 'pharmacist', 'nurse'])(
    '%s cannot export (403, nothing generated) (AC-RPT-005-2, TC-RPT-010)',
    async (role) => {
      const response = await Export('patients', role, `format=csv&reason=${encodeURIComponent(REASON)}`);
      expect(response.status).toBe(403);
      expect(response.text).not.toContain('Registered');
      expect(harness.audit.some((event) => event.action === 'report.export')).toBe(false);
    },
  );

  it('answers 401 without a session', async () => {
    const response = await request(harness.app).get('/api/v1/reports/patients/export?format=csv&reason=abcde');
    expect(response.status).toBe(401);
  });

  it('fails closed when the audit row cannot be written: no data is returned', async () => {
    harness.failAudit.value = true;
    const response = await Export('patients', 'admin', `format=csv&reason=${encodeURIComponent(REASON)}`);
    expect(response.status).toBe(500);
    expect(response.text).not.toContain('Registered');
  });

  it('refuses an unavailable report instead of exporting an empty file', async () => {
    harness.Unregister('billing.revenueByDay');
    const response = await Export('revenue', 'admin', `format=csv&reason=${encodeURIComponent(REASON)}`);
    expect(response.status).toBe(422);
    expect(harness.audit.some((event) => event.action === 'report.export')).toBe(false);
  });

  it('neutralises formula injection in text cells (TC-RPT-011)', async () => {
    const payloads = ['=HYPERLINK("http://example.test","x")', '+1+1', '-2+3', '@SUM(A1:A2)'];
    harness.Register('inventory.stockStatus', () =>
      payloads.map((name, index) => ({
        itemId: `i${index}`, sku: `S${index}`, name, category: 'medicine', unit: 'u', reorderLevel: 0, availableQuantity: 1, onHandQuantity: 1, isLow: false,
      })),
    );
    const response = await Export('stock', 'admin', `format=csv&reason=${encodeURIComponent(REASON)}`);
    expect(response.text).toContain(`"'=HYPERLINK(""http://example.test"",""x"")"`);
    expect(response.text).toContain(",'+1+1,");
    expect(response.text).toContain(",'-2+3,");
    expect(response.text).toContain(",'@SUM(A1:A2),");
    expect(response.text).not.toMatch(/^[=+\-@]/m);
  });

  it('enforces the row cap with a clear message instead of truncating', async () => {
    const make = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ invoiceId: `i${index}`, invoiceNumber: `INV-${index}`, issuedAt: '2026-11-01T00:00:00.000Z', balanceCents: 1 }));
    harness.Register('billing.outstandingInvoices', () => make(MAX_EXPORT_ROWS));
    expect((await Export('outstanding', 'admin', 'format=csv&reason=abcde')).status).toBe(200);
    harness.Register('billing.outstandingInvoices', () => make(MAX_EXPORT_ROWS + 1));
    const response = await Export('outstanding', 'admin', 'format=csv&reason=abcde');
    expect(response.status).toBe(422);
    expect(response.body.error.message).toContain('Narrow');
  });

  it('exports aggregate columns only (no patient identity)', async () => {
    const response = await Export('appointments', 'admin', 'format=csv&reason=abcde');
    expect(response.text).not.toMatch(/patient|name|birth|phone/i);
  });
});

describe('print audit (BR-RPT-02, AC-RPT-005-3)', () => {
  it('records who printed which report and why', async () => {
    const response = await request(harness.app)
      .post('/api/v1/reports/stock/print')
      .set('x-test-role', 'admin')
      .send({ reason: REASON });
    expect(response.status).toBe(200);
    expect(harness.audit.at(-1)).toMatchObject({ action: 'report.print', entityId: 'stock', reason: REASON, roleId: 'admin' });
  });

  it('needs reports.export and a reason', async () => {
    const send = (role: string, body: object) =>
      request(harness.app).post('/api/v1/reports/stock/print').set('x-test-role', role).send(body);
    expect((await send('pharmacist', { reason: REASON })).status).toBe(403);
    expect((await send('admin', {})).status).toBe(400);
    expect((await send('admin', { reason: REASON, extra: 1 })).status).toBe(400);
  });
});

describe('CSV helpers', () => {
  it('escapes quotes, commas and line breaks', () => {
    expect(CsvCell('a,b', 'text')).toBe('"a,b"');
    expect(CsvCell('say "hi"', 'text')).toBe('"say ""hi"""');
    expect(CsvCell('line\nbreak', 'text')).toBe('"line\nbreak"');
    expect(CsvCell(null, 'text')).toBe('');
  });

  it('formats cents without floating point errors, including negatives', () => {
    expect(FormatMoney(0)).toBe('0.00');
    expect(FormatMoney(5)).toBe('0.05');
    expect(FormatMoney(250050)).toBe('2500.50');
    expect(FormatMoney(-150)).toBe('-1.50');
    expect(CsvCell(-150, 'money')).toBe('-1.50');
    expect(CsvCell(-3, 'int')).toBe('-3');
  });

  it('neutralises tab and carriage-return prefixes too', () => {
    expect(CsvCell('\tcmd', 'text')).toBe("'\tcmd");
    expect(CsvCell('\rcmd', 'text')).toBe('"\'\rcmd"');
  });
});
