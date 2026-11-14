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
});
