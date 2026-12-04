import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { SettingsPage } from '../src/pages/SettingsPage';

const data = DataProvider.Instance();

interface ModuleFlow {
  disableModuleName: string;
  disableModuleCode: string;
  disabledStatus: number;
  disabledErrorCode: string;
}

const flow = data.Get<ModuleFlow>('settingsFlow');

/**
 * Disruptive: disabling a module affects every signed-in user, so this spec runs in its own Playwright project
 * ("disruptive") after the main project has finished (see playwright.config.ts).
 */
test.describe.configure({ mode: 'serial' });

test.describe('Module disable and re-enable @settings @modules @US-SET-002 @FR-SET-002', () => {
  test('TC-SET-004 disabling a module blocks its API with 503 and its pages; enabling restores it @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const settings = new SettingsPage(page);
    await signInAs('admin');
    await settings.Open();
    await settings.OpenTab('Modules');
    await settings.ExpectModuleState(flow.disableModuleName, 'Enabled');
    const billing = await clinicApi.As('billingClerk');
    expect((await billing.Get('/reports')).ok).toBe(true);
    try {
      await settings.DisableModule(flow.disableModuleName);
      await settings.ExpectModuleState(flow.disableModuleName, 'Disabled');
      const blocked = await billing.Get('/reports');
      expect(blocked.status).toBe(flow.disabledStatus);
      expect(blocked.errorCode).toBe(flow.disabledErrorCode);
      // The other modules keep working while this one is off (fault isolation).
      expect((await billing.Get('/invoices')).ok).toBe(true);
      await page.goto(data.GetPagePath('Reports'));
      await expect(page.getByRole('alert').or(page.getByText(/disabled|not available/i)).first()).toBeVisible();
    } finally {
      await page.goto(data.GetPagePath('Settings'));
      await settings.OpenTab('Modules');
      if (await page.getByRole('button', { name: `Enable ${flow.disableModuleName}` }).count()) {
        await settings.EnableModule(flow.disableModuleName);
      }
    }
    await settings.ExpectModuleState(flow.disableModuleName, 'Enabled');
    expect((await billing.Get('/reports')).ok).toBe(true);
    await page.goto(data.GetPagePath('Reports'));
    await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
  });

  test('TC-ISO-001 disabling Inventory leaves every other module working; Inventory alone answers 503 @regression @isolation', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const isolation = data.Get<{
      moduleName: string;
      disabledStatus: number;
      disabledErrorCode: string;
      stillWorkingEndpoints: string[];
      stillWorkingRole: 'admin';
      probeRole: 'pharmacist';
      probeEndpoint: string;
      stillWorkingPages: string[];
    }>('isolationFlow');
    const settings = new SettingsPage(page);
    await signInAs('admin');
    await settings.Open();
    await settings.OpenTab('Modules');
    const admin = await clinicApi.As(isolation.stillWorkingRole);
    const pharmacist = await clinicApi.As(isolation.probeRole);
    try {
      await settings.DisableModule(isolation.moduleName);
      await settings.ExpectModuleState(isolation.moduleName, 'Disabled');
      const blocked = await pharmacist.Get(isolation.probeEndpoint);
      expect(blocked.status).toBe(isolation.disabledStatus);
      expect(blocked.errorCode).toBe(isolation.disabledErrorCode);
      for (const endpoint of isolation.stillWorkingEndpoints) {
        const response = await admin.Get(endpoint);
        expect(response.status, `${endpoint} while ${isolation.moduleName} is disabled`).not.toBe(isolation.disabledStatus);
        expect(response.status, endpoint).toBeLessThan(500);
      }
      for (const name of isolation.stillWorkingPages) {
        await page.goto(data.GetPagePath(name));
        await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      }
    } finally {
      await page.goto(data.GetPagePath('Settings'));
      await settings.OpenTab('Modules');
      if (await page.getByRole('button', { name: `Enable ${isolation.moduleName}` }).count()) {
        await settings.EnableModule(isolation.moduleName);
      }
    }
    await settings.ExpectModuleState(isolation.moduleName, 'Enabled');
    expect((await pharmacist.Get(isolation.probeEndpoint)).ok).toBe(true);
  });
});
