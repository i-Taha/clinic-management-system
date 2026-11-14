import { test, expect } from '../../src/fixtures/auth-fixtures';
import { RunAxeScan } from '../../src/utils/axe-helper';

test.describe('Application shell smoke @smoke @P1 @shell', () => {
  test('health endpoint reports ok @TS-007', async ({ request, data }) => {
    const response = await request.get(data.GetEnvironment().healthPath);
    expect(response.status()).toBe(200);
    const body = (await response.json()) as { status: string };
    expect(body.status).toBe('ok');
  });

  test('login page renders its form @TS-007', async ({ loginPage }) => {
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    await loginPage.ExpectApplicationTitle();
  });

  test('unauthenticated shell loads without console errors @TS-007', async ({
    loginPage,
    consoleCollector,
    page,
  }) => {
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    await page.waitForLoadState('networkidle');
    expect(consoleCollector.GetErrors()).toEqual([]);
  });

  test('login form is keyboard operable @TS-007 @a11y', async ({ loginPage }) => {
    await loginPage.Open();
    await loginPage.ExpectUsernameFocused();
    await loginPage.TabThroughForm();
  });

  test('login page has no serious or critical axe violations @G-24 @a11y', async ({ loginPage, page }) => {
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    expect(await RunAxeScan(page)).toEqual([]);
  });
});

test.describe('Login flows @needs-aut @P1 @auth', () => {
  test.fixme('valid credentials open the shell for every role @needs-aut @FR-AUTH-001', async ({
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

  test.fixme('wrong password shows the generic error @needs-aut @FR-AUTH-002', async ({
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
