import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { AuditPage } from '../src/pages/AuditPage';

const data = DataProvider.Instance();

test.describe('Audit viewer @audit @US-AUD-002 @FR-AUD-002', () => {
  test('TC-AUD-006 the admin opens the audit log and sees entries @smoke @regression', async ({ page, signInAs }) => {
    await signInAs('admin');
    const audit = new AuditPage(page);
    await audit.Open();
    await audit.ExpectLoaded();
    await expect(audit.entries.RowContaining('auth.login').first()).toBeVisible();
  });

  test('TC-AUD-006 TC-AUD-008 filtering by action shows only that action; an unknown action shows an empty state @regression', async ({ page, signInAs }) => {
    await signInAs('admin');
    const audit = new AuditPage(page);
    await audit.Open();
    await audit.ExpectLoaded();
    await audit.FilterByAction(data.Get<string>('auditFlow.actionFilter'));
    await audit.ExpectOnlyAction(data.Get<string>('auditFlow.actionFilter'));
    await audit.FilterByAction('no.such.action');
    await audit.ExpectNoEntries();
    await audit.ResetFilters();
    await audit.ExpectLoaded();
  });

  test('TC-AUD-003 a business action leaves an audit entry for its entity (patient registration) @regression @US-AUD-001', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(0);
    await signInAs('admin');
    const audit = new AuditPage(page);
    await audit.Open();
    await audit.ExpectLoaded();
    await page.getByLabel('Entity ID', { exact: true }).fill(patient.id);
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await audit.ExpectEntry('patient.create');
    // The audit entry must not contain the patient's name or phone number (no PHI in the log).
    await expect(page.getByRole('table', { name: 'Audit entries, newest first' })).not.toContainText(patient.lastName);
    await expect(page.getByRole('table', { name: 'Audit entries, newest first' })).not.toContainText(patient.phone);
  });

  test('TC-AUD-009 the admin verifies the hash chain and sees "Chain valid" @smoke @regression @US-AUD-003', async ({ page, signInAs }) => {
    await signInAs('admin');
    const audit = new AuditPage(page);
    await audit.Open();
    await audit.ExpectLoaded();
    await audit.VerifyChain();
    await audit.ExpectChainValid();
    await audit.ExpectIntegrityFailureBanner(false);
  });

  test('TC-AUD-014 exporting the audit log requires a reason @regression @US-AUD-004', async ({ page, signInAs }) => {
    await signInAs('admin');
    const audit = new AuditPage(page);
    await audit.Open();
    await audit.ExpectLoaded();
    await audit.ExportRequiresReason();
  });

  test('TC-AUD-012 the audit export downloads a CSV with the reason recorded @regression @US-AUD-004', async ({ page, signInAs }) => {
    await signInAs('admin');
    const audit = new AuditPage(page);
    await audit.Open();
    await audit.ExpectLoaded();
    const download = await audit.ExportWithReason(data.Get<string>('auditFlow.exportReason'));
    expect(download.suggestedFilename().toLowerCase()).toMatch(/\.csv$/);
  });

  test('TC-AUD-007 TC-AUD-013 non-admin roles cannot open the audit log nor call its API @regression @rbac', async ({ clinicApi, page, signInAs }) => {
    const doctor = await signInAs('doctor');
    await doctor.OpenRoute(data.GetPagePath('Audit'));
    await doctor.ExpectAccessRestricted();
    await expect(page.getByRole('button', { name: 'Verify chain' })).toHaveCount(0);
    const receptionist = await clinicApi.As('receptionist');
    const response = await receptionist.Get('/audit');
    expect(response.status).toBe(403);
    expect((await receptionist.Get('/audit/verify')).status).toBe(403);
  });
});
