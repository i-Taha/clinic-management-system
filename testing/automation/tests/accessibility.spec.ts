import { test, expect } from '../src/fixtures/auth-fixtures';
import type { UserKey } from '../src/data/data-schema';
import { VisitWorkspacePage } from '../src/pages/VisitWorkspacePage';
import { BillingPage } from '../src/pages/BillingPage';
import { RunAxeScan } from '../src/utils/axe-helper';

interface ScanTarget {
  name: string;
  role: UserKey;
  path: string;
  readyHeading: string | RegExp;
}

const STATIC_TARGETS: ScanTarget[] = [
  { name: 'dashboard', role: 'admin', path: 'Dashboard', readyHeading: 'Dashboard' },
  { name: 'patient list', role: 'receptionist', path: 'Patients', readyHeading: 'Patients' },
  { name: 'appointment calendar', role: 'receptionist', path: 'Appointments', readyHeading: 'Appointments' },
  { name: 'queue board', role: 'receptionist', path: 'Queue', readyHeading: 'Queue' },
  { name: 'inventory', role: 'pharmacist', path: 'Inventory', readyHeading: 'Inventory' },
  { name: 'audit log', role: 'admin', path: 'Audit', readyHeading: 'Audit log' },
  { name: 'reports', role: 'admin', path: 'Reports', readyHeading: 'Reports' },
  { name: 'settings', role: 'admin', path: 'Settings', readyHeading: 'Settings' },
  { name: 'users', role: 'admin', path: 'Users', readyHeading: 'Users' },
  { name: 'my account', role: 'nurse', path: 'Account', readyHeading: 'My account' },
];

test.describe('Accessibility WCAG 2.1 AA (axe): no serious or critical violations @a11y @G-24 @US-TS-013', () => {
  test('TC-ACC-000 scanner sanity: the axe helper reports a deliberately inaccessible element @regression', async ({ loginPage, page }) => {
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    await page.evaluate(() => {
      const image = document.createElement('img');
      image.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
      document.body.appendChild(image);
    });
    const violations = await RunAxeScan(page);
    expect(violations.map((violation) => violation.id)).toContain('image-alt');
  });

  test('TC-ACC-001 the login page @smoke @regression', async ({ loginPage, page }) => {
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    expect(await RunAxeScan(page)).toEqual([]);
  });

  for (const target of STATIC_TARGETS) {
    test(`TC-ACC-002 ${target.name} @regression`, async ({ data, page, signInAs }) => {
      await signInAs(target.role);
      await page.goto(data.GetPagePath(target.path === 'Dashboard' ? 'Dashboard' : target.path));
      await expect(page.getByRole('heading', { level: 1, name: target.readyHeading })).toBeVisible();
      await expect(page.getByText('Loading')).toHaveCount(0);
      await page.waitForLoadState('networkidle');
      expect(await RunAxeScan(page)).toEqual([]);
    });
  }

  test('TC-ACC-002 the visit workspace (vitals, exam, diagnosis and notes tabs) @regression', async ({ clinicApi, page, signInAs }) => {
    const { visitId } = await clinicApi.OpenVisit(0);
    await signInAs('doctor');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    for (const tab of ['Vitals', 'History & Exam', 'Diagnosis', 'Notes']) {
      await workspace.OpenTab(tab);
      await page.waitForLoadState('networkidle');
      expect(await RunAxeScan(page), `tab ${tab}`).toEqual([]);
    }
  });

  test('TC-ACC-002 the invoice editor and the payment dialog @regression', async ({ clinicApi, page, signInAs }) => {
    const invoice = await clinicApi.IssuedInvoice(0);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.ExpectInvoice(invoice.invoiceNumber, 'Issued');
    expect(await RunAxeScan(page), 'invoice editor').toEqual([]);
    await editor.OpenPaymentDialog();
    expect(await RunAxeScan(page), 'payment dialog').toEqual([]);
  });

  test('TC-ACC-002 the register-patient form and a patient record @regression', async ({ clinicApi, page, signInAs }) => {
    const patient = await clinicApi.CreatePatient(1);
    await signInAs('receptionist');
    await page.goto('/patients/new');
    await expect(page.getByRole('heading', { level: 1, name: 'Register patient' })).toBeVisible();
    expect(await RunAxeScan(page), 'register form').toEqual([]);
    await page.goto(`/patients/${patient.id}`);
    await expect(page.getByRole('heading', { level: 1, name: `${patient.lastName}, ${patient.firstName}` })).toBeVisible();
    expect(await RunAxeScan(page), 'patient record').toEqual([]);
  });
});
