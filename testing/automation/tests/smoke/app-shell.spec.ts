import { test, expect } from '../../src/fixtures/auth-fixtures';
import { RunAxeScan } from '../../src/utils/axe-helper';

test.describe('Application shell smoke @smoke @P1 @shell', () => {
  test('TC-TS-004 health endpoint reports ok @FR-TS-002', async ({ request, data }) => {
    const response = await request.get(data.GetEnvironment().healthPath);
    expect(response.status()).toBe(200);
    const body = (await response.json()) as { status: string };
    expect(body.status).toBe('ok');
  });

  test('TC-AUT-001 login page renders its form @FR-TS-003', async ({ loginPage }) => {
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    await loginPage.ExpectApplicationTitle();
  });

  test('TC-TS-004 unauthenticated shell loads without console errors @FR-TS-002', async ({
    loginPage,
    consoleCollector,
    page,
  }) => {
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    await page.waitForLoadState('networkidle');
    expect(consoleCollector.GetErrors()).toEqual([]);
  });

  test('TC-ACC-003 login form is keyboard operable @FR-TS-006 @a11y', async ({ loginPage }) => {
    await loginPage.Open();
    await loginPage.ExpectUsernameFocused();
    await loginPage.TabThroughForm();
  });

  test('TC-ACC-001 login page has no serious or critical axe violations @G-24 @a11y', async ({ loginPage, page }) => {
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    expect(await RunAxeScan(page)).toEqual([]);
  });
});

test.describe('Login flows @P1 @auth', () => {
  test('TC-AUT-001 valid credentials open the shell for every role @FR-AUT-001', async ({
    data,
    signInAs,
  }) => {
    for (const role of data.GetUserKeys()) {
      const dashboard = await signInAs(role);
      const user = data.GetUser(role);
      await dashboard.ExpectSignedInAs(user.displayName, user.role);
      await dashboard.navMenu.ExpectContainsItems(data.GetNavForRole(user.role));
      await dashboard.SignOut();
    }
  });

  test('TC-AUT-002 wrong password shows the generic error @FR-AUT-001', async ({
    loginPage,
    data,
  }) => {
    await loginPage.Open();
    await loginPage.SubmitCredentials(
      data.GetUser('admin').username,
      data.GetData().invalidCredentials.wrongPassword,
    );
    await loginPage.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
  });
});
