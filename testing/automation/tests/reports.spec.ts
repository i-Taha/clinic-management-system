import { readFileSync } from 'node:fs';
import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { ReportsPage } from '../src/pages/ReportsPage';

const data = DataProvider.Instance();
const reportsByRole = data.GetData().rbac.reportsByRole as Record<string, string[]>;
const flow = data.Get<{ exportReason: string; shortReason: string; exportReportName: string; exportReportTitle: string }>('reportsFlow');

test.describe('Reports per role @reports @US-RPT-002 @FR-RPT-002', () => {
  for (const key of data.GetUserKeys()) {
    const user = data.GetUser(key);
    const titles = reportsByRole[user.role];
    if (!titles) continue;
    test(`TC-RPT-002 TC-RPT-007 ${user.role} sees exactly the permitted reports @regression @rbac`, async ({ page, signInAs }) => {
      await signInAs(key);
      const reports = new ReportsPage(page);
      await reports.Open();
      await reports.ExpectCatalogue(titles);
    });
  }

  test('TC-RPT-013 the admin runs the revenue report and an invalid date range is refused @smoke @regression', async ({ page, signInAs }) => {
    await signInAs('admin');
    const reports = new ReportsPage(page);
    await reports.OpenByName(flow.exportReportName);
    await reports.ExpectReportLoaded();
    await reports.RunWithRange(data.ResolveDate(-5), data.ResolveDate(-10));
    await reports.ExpectRangeError();
    await reports.RunWithRange(data.ResolveDate(-10), data.ResolveDate(0));
    await reports.ExpectReportLoaded();
  });

  test('TC-RPT-009 CSV export needs a reason (min. 5 characters), then downloads a non-empty CSV @smoke @regression @G-04', async ({
    page,
    signInAs,
  }) => {
    await signInAs('admin');
    const reports = new ReportsPage(page);
    await reports.OpenByName(flow.exportReportName);
    await reports.ExpectReportLoaded();
    await reports.ExpectExportReasonRejected(flow.shortReason);
    const download = await reports.ExportWithReason(flow.exportReason);
    expect(download.suggestedFilename().toLowerCase()).toContain(flow.exportReportName);
    expect(download.suggestedFilename().toLowerCase()).toMatch(/\.csv$/);
    const filePath = await download.path();
    expect(readFileSync(filePath, 'utf8').trim().length).toBeGreaterThan(0);
    await reports.ExpectToast('CSV export downloaded');
  });

  test('TC-RPT-010 only the admin may export: other roles see the report without an Export button @regression @rbac', async ({
    page,
    signInAs,
  }) => {
    await signInAs('billingClerk');
    const reports = new ReportsPage(page);
    await reports.OpenByName(flow.exportReportName);
    await reports.ExpectReportLoaded();
    await reports.ExpectExportVisible(false);
  });

  test('TC-RPT-002 a report outside the role is not available (doctor opening the revenue report) @regression @rbac', async ({ page, signInAs }) => {
    await signInAs('doctor');
    const reports = new ReportsPage(page);
    await reports.OpenByName(flow.exportReportName);
    await reports.ExpectNotAllowed();
  });

  test('TC-RPT-010 the export API refuses a missing reason and non-admin roles @regression @sec', async ({ clinicApi }) => {
    const admin = await clinicApi.As('admin');
    const missing = await admin.Get(`/reports/${flow.exportReportName}/export?format=csv`);
    expect(missing.status).toBe(400);
    const billing = await clinicApi.As('billingClerk');
    const denied = await billing.Get(`/reports/${flow.exportReportName}/export?format=csv&reason=${encodeURIComponent(flow.exportReason)}`);
    expect(denied.status).toBe(403);
  });
});
