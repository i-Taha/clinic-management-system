import { test, expect } from '../src/fixtures/auth-fixtures';
import { AccountPage } from '../src/pages/AccountPage';
import { DashboardPage } from '../src/pages/DashboardPage';
import { LoginPage } from '../src/pages/LoginPage';

test.describe('Change password @auth @US-AUT-004 @FR-AUT-004', () => {
  test('TC-AUT-016 a user changes the own password and signs in with the new one @smoke @regression', async ({
    clinicApi,
    data,
    page,
    signInWith,
  }) => {
    const created = await clinicApi.CreateUser('receptionist');
    const flow = data.Get<{ newPassword: string }>('accountFlow');
    const dashboard = await signInWith(created);
    await dashboard.navMenu.GoTo('My account');
    const account = new AccountPage(page);
    await account.ChangePassword(created.password, flow.newPassword);
    await account.ExpectPasswordChanged();
    await dashboard.SignOut();

    const loginPage = new LoginPage(page);
    await loginPage.SignInAs(created);
    await loginPage.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
    await loginPage.SignInAs({ username: created.username, password: flow.newPassword });
    await new DashboardPage(page).ExpectShellVisible();
  });

  test('TC-AUT-019 a wrong current password is refused @regression', async ({ clinicApi, data, page, signInWith }) => {
    const created = await clinicApi.CreateUser('nurse');
    const flow = data.Get<{ newPassword: string; currentWrong: string }>('accountFlow');
    const dashboard = await signInWith(created);
    await dashboard.navMenu.GoTo('My account');
    const account = new AccountPage(page);
    await account.ChangePassword(flow.currentWrong, flow.newPassword);
    await account.ExpectFieldError(data.GetMessage('password.currentIncorrect').replace(/\.$/, ''));
  });

  test('TC-AUT-017 weak passwords and a mismatching confirmation are rejected @regression', async ({
    clinicApi,
    data,
    page,
    signInWith,
  }) => {
    const created = await clinicApi.CreateUser('pharmacist');
    const flow = data.Get<{ newPassword: string; weakPassword: string; mismatchPassword: string }>('accountFlow');
    const policy = data.Get<{ minLength: number; elevenCharPassword: string; weakPasswords: string[] }>('passwordPolicy');
    const dashboard = await signInWith(created);
    await dashboard.navMenu.GoTo('My account');
    const account = new AccountPage(page);
    await account.ChangePassword(created.password, flow.weakPassword);
    await account.ExpectFieldError(`Use at least ${policy.minLength} characters`);
    await account.ChangePassword(created.password, policy.elevenCharPassword);
    await account.ExpectFieldError(`Use at least ${policy.minLength} characters`);
    await account.ChangePassword(created.password, flow.newPassword, flow.mismatchPassword);
    await account.ExpectFieldError('passwords do not match');
    const common = policy.weakPasswords.find((entry) => entry.length >= policy.minLength && !/[A-Z]/.test(entry)) as string;
    await account.ChangePassword(created.password, common);
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page.getByText('Your password was changed')).toHaveCount(0);
    await account.ChangePassword(created.password, `${created.username}#2026`);
    await expect(page.getByText('Your password was changed')).toHaveCount(0);
  });

  test('TC-AUT-018 the exact minimum length (12) is accepted @regression @boundary', async ({
    clinicApi,
    data,
    page,
    signInWith,
  }) => {
    const created = await clinicApi.CreateUser('doctor');
    const policy = data.Get<{ twelveCharPassword: string }>('passwordPolicy');
    const dashboard = await signInWith(created);
    await dashboard.navMenu.GoTo('My account');
    const account = new AccountPage(page);
    await account.ChangePassword(created.password, policy.twelveCharPassword);
    await account.ExpectPasswordChanged();
  });
});

test.describe('Inactivity logout @auth @US-AUT-005 @FR-AUT-005', () => {
  test('TC-AUT-024 the idle timer warns, then signs the user out with the inactivity notice @regression', async ({
    clinicApi,
    data,
    page,
  }) => {
    const created = await clinicApi.CreateUser('receptionist');
    const inactivity = data.Get<{ timeoutSeconds: number; warningSeconds: number; signedOutNotice: string; warningTitle: string }>(
      'inactivity',
    );
    // The idle timer runs on browser time: fake time lets the test cross the timeout without waiting 15 minutes.
    await page.clock.install();
    const loginPage = new LoginPage(page);
    await loginPage.Open();
    await loginPage.SignInAs(created);
    await new DashboardPage(page).ExpectShellVisible();
    await page.clock.runFor((inactivity.timeoutSeconds - inactivity.warningSeconds + 5) * 1000);
    await expect(page.getByRole('dialog', { name: inactivity.warningTitle })).toBeVisible();
    await page.clock.runFor((inactivity.warningSeconds + 5) * 1000);
    await loginPage.ExpectFormVisible();
    await loginPage.ExpectNotice(inactivity.signedOutNotice);
  });

  test('TC-AUT-024 choosing "Stay signed in" keeps the session @regression', async ({ clinicApi, data, page }) => {
    const created = await clinicApi.CreateUser('nurse');
    const inactivity = data.Get<{ timeoutSeconds: number; warningSeconds: number; warningTitle: string }>('inactivity');
    await page.clock.install();
    const loginPage = new LoginPage(page);
    await loginPage.Open();
    await loginPage.SignInAs(created);
    await new DashboardPage(page).ExpectShellVisible();
    await page.clock.runFor((inactivity.timeoutSeconds - inactivity.warningSeconds + 5) * 1000);
    const dialog = page.getByRole('dialog', { name: inactivity.warningTitle });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Stay signed in' }).click();
    await expect(dialog).toBeHidden();
    await page.clock.runFor(10_000);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  });
});
