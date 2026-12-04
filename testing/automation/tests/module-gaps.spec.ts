import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { RawHttp } from '../src/api/raw-http';
import { BillingPage } from '../src/pages/BillingPage';
import { QueuePage } from '../src/pages/QueuePage';
import { SettingsPage } from '../src/pages/SettingsPage';
import { UniqueCode } from '../src/utils/unique';

const data = DataProvider.Instance();
const gaps = data.Get<{
  queueRefreshMaxMs: number;
  auditPageSize: number;
  retentionLabel: string;
  retentionNewYears: number;
  controlledItemName: string;
  deactivatedItemName: string;
  draftMark: string;
}>('gapChecks');
const api = RawHttp.ApiBase();

test.describe('Module gap checks (queue, audit, billing, inventory, prescriptions, retention) @regression', () => {
  test('TC-APT-026 the queue board shows a walk-in registered elsewhere without a reload, within 30 seconds @appointments', async ({ clinicApi, page, signInAs }) => {
    const patient = await clinicApi.CreatePatient(3);
    // The board is watched as a nurse and the walk-in is created through the receptionist's API session, so the
    // browser and the API never share one user's sessions (KI-21: only 3 concurrent sessions per user).
    await signInAs('nurse');
    const queue = new QueuePage(page);
    await queue.Open();
    await queue.ExpectRegisterWalkInVisible(false);
    const doctorId = await clinicApi.DefaultDoctorId();
    const receptionist = await clinicApi.As('receptionist');
    const walkIn = await receptionist.Post('/walk-ins', { patientId: patient.id, doctorId, reason: data.Get<string>('appointments.valid.1.reason') });
    expect(walkIn.ok, `walk-in API: ${walkIn.errorMessage}`).toBe(true);
    await queue.ExpectWaitingWithin(`${patient.lastName}, ${patient.firstName}`, gaps.queueRefreshMaxMs);
  });

  test('TC-AUD-005 no password, CSRF token or session token appears in the newest audit entries @audit @sec', async ({ data: testData }) => {
    const wrong = await RawHttp.Anonymous();
    await wrong.post(`${api}/auth/login`, { data: { username: testData.GetUser('doctor').username, password: testData.Get<string>('invalidCredentials.wrongPassword') } });
    await wrong.dispose();
    const doctor = await RawHttp.LoginAs(testData.GetUser('doctor'));
    const cookieValue = /cms_session=([^;]+)/.exec(doctor.setCookie)?.[1] ?? '';
    const admin = await RawHttp.LoginAs(testData.GetUser('admin'));
    try {
      const response = await admin.context.get(`${api}/audit?limit=${gaps.auditPageSize}`);
      expect(response.status()).toBe(200);
      const text = await response.text();
      expect(text.length).toBeGreaterThan(100);
      const secrets = [
        ...testData.GetUserKeys().map((key) => testData.GetUser(key).password),
        testData.Get<string>('invalidCredentials.wrongPassword'),
        doctor.csrfToken,
        admin.csrfToken,
        cookieValue,
      ].filter((value) => value.length > 0);
      expect(secrets.length).toBeGreaterThan(8);
      for (const secret of secrets) expect(text).not.toContain(secret);
    } finally {
      await RawHttp.Close(doctor);
      await RawHttp.Close(admin);
    }
  });

  test('TC-BIL-031 a draft invoice prints with a DRAFT mark @billing', async ({ clinicApi, page, signInAs }) => {
    const invoice = await clinicApi.DraftInvoice(3);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.OpenPrint();
    await editor.ExpectPrintView(invoice.invoiceNumber);
    await expect(page.getByText(new RegExp(`^${gaps.draftMark}`)).first()).toBeVisible();
  });

  test('TC-RX-017 the billing clerk asking for a prescription print gets 403 @prescriptions @sec', async ({ clinicApi, data: testData }) => {
    const { visitId } = await clinicApi.OpenVisit(3);
    const item = await clinicApi.FindItem(testData.Get<string>('rxFlow.safeDrugSearch'));
    const rxId = await clinicApi.IssuePrescription(visitId, item, Number(testData.Get<string>('rxFlow.line.quantity')));
    const clerk = await RawHttp.LoginAs(testData.GetUser('billingClerk'));
    try {
      const denied = await clerk.context.get(`${api}/prescriptions/${rxId}/print`);
      expect(denied.status()).toBe(403);
    } finally {
      await RawHttp.Close(clerk);
    }
  });

  test('TC-INV-019 a deactivated item is refused on a new prescription and stays readable with its history @inventory', async ({ clinicApi, data: testData }) => {
    const item = await clinicApi.CreateItem(UniqueCode(gaps.deactivatedItemName));
    const { visitId } = await clinicApi.OpenVisit(3);
    const pharmacist = await clinicApi.As('pharmacist');
    expect((await pharmacist.Patch(`/inventory/items/${item.id}`, { isActive: false })).ok).toBe(true);
    const doctor = await clinicApi.As('doctor');
    const line = testData.Get<{ dose: string; frequency: string; durationDays: string }>('rxFlow.line');
    const refused = await doctor.Post('/prescriptions', {
      visitId,
      lines: [{ itemId: item.id, drugName: item.name, dose: line.dose, frequency: line.frequency, durationDays: Number(line.durationDays), quantity: 1 }],
    });
    expect(refused.ok, 'a prescription for a deactivated item must be refused').toBe(false);
    expect([400, 409, 422]).toContain(refused.status);
    const kept = await pharmacist.Get<{ isActive: boolean; name: string }>(`/inventory/items/${item.id}`);
    expect(kept.ok).toBe(true);
    expect(kept.data.isActive).toBe(false);
    await clinicApi.Release();
  });

  test('TC-INV-020 a controlled-flagged item is refused at the catalogue, so it can never be dispensed @inventory @sec', async ({ clinicApi }) => {
    const pharmacist = await clinicApi.As('pharmacist');
    const created = await pharmacist.Post('/inventory/items', {
      sku: UniqueCode('CTRL'),
      name: UniqueCode(gaps.controlledItemName),
      category: 'medicine',
      unit: 'tablet',
      reorderLevel: 0,
      isControlled: true,
    });
    expect(created.ok).toBe(false);
    expect(created.status).toBe(422);
    expect(created.errorCode).toBe('BUSINESS_RULE_VIOLATION');
    await clinicApi.Release();
  });

  test('TC-SET-017 the admin sets the retention period; it is saved and restored afterwards @settings', async ({ page, signInAs }) => {
    await signInAs('admin');
    const settings = new SettingsPage(page);
    await settings.Open();
    await settings.OpenTab('Retention');
    const original = await settings.ReadNumberSetting(gaps.retentionLabel);
    try {
      await settings.SetNumberSetting(gaps.retentionLabel, String(gaps.retentionNewYears));
      await settings.ExpectToast('Settings saved.');
      await page.reload();
      await settings.OpenTab('Retention');
      expect(await settings.ReadNumberSetting(gaps.retentionLabel)).toBe(String(gaps.retentionNewYears));
    } finally {
      await settings.SetNumberSetting(gaps.retentionLabel, original);
    }
  });

  test('TC-RPT-015 the print media layout hides the navigation and keeps the report content @reports', async ({ page, signInAs }) => {
    const dashboard = await signInAs('admin');
    await dashboard.OpenRoute(data.GetPagePath('Reports'));
    await dashboard.ExpectHeading('Reports');
    await page.emulateMedia({ media: 'print' });
    await dashboard.ExpectNavigationHiddenForPrint();
    await dashboard.ExpectHeading('Reports');
  });
});
