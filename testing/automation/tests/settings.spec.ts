import { existsSync, readdirSync } from 'node:fs';
import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { SettingsPage } from '../src/pages/SettingsPage';

const data = DataProvider.Instance();

interface SettingsFlow {
  clinicName: string;
  backup: { passphrase: string; wrongPassphrase: string; shortPassphrase: string };
}

const flow = data.Get<SettingsFlow>('settingsFlow');
const originalClinicName = data.Get<string>('settings.clinicProfile.name');

test.describe('Settings @settings @US-SET-001 @FR-SET-001', () => {
  test('TC-SET-003 the admin sees all settings tabs; other roles cannot open Settings @smoke @regression @rbac', async ({
    page,
    signInAs,
  }) => {
    const settings = new SettingsPage(page);
    const admin = await signInAs('admin');
    await settings.Open();
    await settings.ExpectTabs(['Clinic profile', 'Operations', 'Security', 'Modules', 'Backup and restore', 'Retention', 'Encryption']);
    await admin.SignOut();
    const receptionist = await signInAs('receptionist');
    await receptionist.OpenRoute(data.GetPagePath('Settings'));
    await receptionist.ExpectAccessRestricted();
  });

  test('TC-SET-001 the admin changes the clinic name; it is saved and restored afterwards @regression', async ({ page, signInAs }) => {
    await signInAs('admin');
    const settings = new SettingsPage(page);
    await settings.Open();
    try {
      await settings.SaveClinicName(flow.clinicName);
      await settings.ExpectToast('Settings saved.');
      await page.reload();
      await settings.ExpectClinicName(flow.clinicName);
    } finally {
      await settings.SaveClinicName(originalClinicName);
    }
    await page.reload();
    await settings.ExpectClinicName(originalClinicName);
  });

  test('TC-SET-018 a value below the documented minimum is refused (audit retention 5 < 6 years) @regression @negative @boundary', async ({
    page,
    signInAs,
  }) => {
    await signInAs('admin');
    const settings = new SettingsPage(page);
    await settings.Open();
    await settings.OpenTab('Retention');
    await settings.SetNumberSetting('Audit Log Years', String(data.Get<number>('boundaries.auditRetentionYears.below')));
    await settings.ExpectSettingError('Audit Log Years');
    await expect(page.locator('.cms-toast-region').getByText('Settings saved.')).toHaveCount(0);
  });

  test('TC-SET-005 core modules are shown as locked and cannot be disabled @regression', async ({ page, signInAs }) => {
    await signInAs('admin');
    const settings = new SettingsPage(page);
    await settings.Open();
    await settings.OpenTab('Modules');
    await settings.ExpectCoreModulesLocked();
    await expect(page.getByRole('button', { name: /^Disable (Authentication|Audit)/ })).toHaveCount(0);
  });

  test('TC-SET-014 the encryption tab reports that all stored values are encrypted @regression @sec', async ({ page, signInAs }) => {
    await signInAs('admin');
    const settings = new SettingsPage(page);
    await settings.Open();
    await settings.OpenTab('Encryption');
    await expect(page.getByText('All stored values encrypted')).toBeVisible();
  });
});

test.describe('Backup and verify @settings @US-SET-003 @FR-SET-003', () => {
  // The server allows one backup/restore at a time ("Another backup or restore is already running").
  test.describe.configure({ mode: 'serial' });

  test('TC-SET-006 the admin creates an encrypted backup in the configured folder and verifies it with the passphrase @smoke @regression', async ({
    page,
    signInAs,
  }) => {
    await signInAs('admin');
    const settings = new SettingsPage(page);
    await settings.Open();
    await settings.OpenTab('Backup and restore');
    await settings.ExpectShortPassphraseBlocked(flow.backup.shortPassphrase);
    await settings.CreateBackup(flow.backup.passphrase);
    await settings.ExpectBackupListed();
    const folder = (await page.locator('code').first().textContent()) ?? '';
    expect(existsSync(folder), `backup folder ${folder} exists`).toBe(true);
    expect(readdirSync(folder).some((name) => name.endsWith('.cmsbk'))).toBe(true);
    expect(folder.toLowerCase()).toContain('backups');
    await settings.VerifyFirstBackup(flow.backup.passphrase);
    await settings.ExpectToast('Backup verified.');
  });

  test('TC-SET-011 verifying with the wrong passphrase fails and reports the problem @regression @negative', async ({ page, signInAs }) => {
    await signInAs('admin');
    const settings = new SettingsPage(page);
    await settings.Open();
    await settings.OpenTab('Backup and restore');
    await settings.CreateBackup(flow.backup.passphrase);
    await settings.VerifyFirstBackup(flow.backup.wrongPassphrase);
    await settings.ExpectVerifyFailed();
    await settings.CancelDialog();
  });

  test('TC-SET-003 the backup API is closed to every other role (403) @regression @sec', async ({ clinicApi }) => {
    for (const role of ['doctor', 'billingClerk', 'pharmacist'] as const) {
      const session = await clinicApi.As(role);
      expect((await session.Get('/backups')).status, role).toBe(403);
    }
  });
});
