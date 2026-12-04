import { test, expect } from '../src/fixtures/auth-fixtures';
import { DashboardPage } from '../src/pages/DashboardPage';
import { LoginPage } from '../src/pages/LoginPage';
import { UsersPage } from '../src/pages/UsersPage';

test.describe('Login and logout @auth @US-AUT-001 @FR-AUT-001', () => {
  test('TC-AUT-001 valid login lands on the role home with the display name @smoke @regression', async ({
    signInAs,
    data,
    page,
  }) => {
    const dashboard = await signInAs('receptionist');
    const user = data.GetUser('receptionist');
    await dashboard.ExpectSignedInAs(user.displayName, user.role);
    await expect(page).toHaveURL((url) => url.pathname === data.GetPagePath('Dashboard'));
  });

  test('TC-AUT-002 wrong password shows the generic error and stays on the login page @smoke @regression', async ({
    loginPage,
    data,
    page,
  }) => {
    await loginPage.Open();
    await loginPage.SubmitCredentials(data.GetUser('admin').username, data.Get<string>('invalidCredentials.wrongPassword'));
    await loginPage.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
    await loginPage.ExpectFormVisible();
    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0);
  });

  test('TC-AUT-003 unknown username shows the same generic error (no user enumeration) @regression', async ({
    loginPage,
    data,
  }) => {
    const unknown = data.Get<{ username: string; password: string }>('invalidCredentials.unknownUser');
    await loginPage.Open();
    await loginPage.SubmitCredentials(unknown.username, unknown.password);
    await loginPage.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
  });

  test('TC-AUT-004 logout ends the session; protected pages need a new login @smoke @regression', async ({
    signInAs,
    page,
    data,
  }) => {
    const dashboard = await signInAs('receptionist');
    await dashboard.SignOut();
    await dashboard.ExpectSignedOut();
    await page.goBack();
    await page.goto(data.GetPagePath('Patients'));
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    const probe = await page.request.get(`${data.GetEnvironment().apiBase}/auth/me`);
    expect(probe.status()).toBe(401);
  });

  test('TC-AUT-005 empty username and password are rejected before any request @regression', async ({
    loginPage,
    data,
    page,
  }) => {
    const empty = data.Get<{ username: string; password: string }>('boundaries.login.emptyValues');
    const loginCalls: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/auth/login')) loginCalls.push(request.url());
    });
    await loginPage.Open();
    await loginPage.SubmitCredentials(empty.username, empty.password);
    await loginPage.ExpectErrorMessage('Enter your username and password.');
    expect(loginCalls).toEqual([]);
  });

  test('TC-AUT-001 BUG-004 signing in from the explicit /login route lands on a working home page @regression', async ({
    loginPage,
    data,
    page,
  }) => {
    await loginPage.OpenLoginRoute();
    await loginPage.SignInAs(data.GetUser('admin'));
    await expect(page.getByText('Page not found')).toHaveCount(0);
  });
});

test.describe('Lockout after failed attempts @auth @US-AUT-005 @FR-AUT-005', () => {
  test('TC-AUT-021 TC-AUT-013 locks the account after the configured failures, blocks the correct password, admin unlocks by reset @regression', async ({
    browser,
    clinicApi,
    data,
    page,
  }) => {
    const created = await clinicApi.CreateUser('receptionist');
    const loginPage = new LoginPage(page);
    await loginPage.Open();
    const attempts = data.GetEnvironment().maxLoginAttempts;
    const wrong = data.Get<string>('invalidCredentials.wrongPassword');
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      await loginPage.SubmitCredentials(created.username, wrong);
      await loginPage.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
    }
    // AC-AUT-005-1: the attempt after the limit is blocked even with the correct password (F-07: same generic message, no enumeration).
    await loginPage.SubmitCredentials(created.username, created.password);
    await loginPage.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0);

    // Admin (second, isolated browser context) sees the lock and resets the password.
    const adminContext = await browser.newContext({ baseURL: process.env.UI_BASE_URL ?? data.GetEnvironment().baseUrl });
    const adminPage = await adminContext.newPage();
    const adminLogin = new LoginPage(adminPage);
    await adminLogin.Open();
    await adminLogin.SignInAs(data.GetUser('admin'));
    await new DashboardPage(adminPage).ExpectShellVisible();
    const users = new UsersPage(adminPage);
    await users.Open();
    await users.SearchFor(created.username);
    await users.ExpectUserListed(created.username, 'Locked');
    const detail = await users.OpenUser(created.username);
    await detail.ExpectLocked();
    await detail.ResetPasswordWith(data.Get<string>('accountFlow.newPassword'));
    await adminContext.close();

    await loginPage.Open();
    await loginPage.SignInAs({ username: created.username, password: data.Get<string>('accountFlow.newPassword') });
    await new DashboardPage(page).ExpectShellVisible();
  });
});

test.describe('Session handling @auth @US-AUT-001', () => {
  test('TC-AUT-009 an unauthenticated visit to a protected URL shows the login form @smoke @regression', async ({ page, data }) => {
    await page.goto(data.GetPagePath('Patients'));
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0);
  });

  test('TC-AUT-012 a deactivated user can no longer sign in and the open session ends @regression @US-AUT-003', async ({
    clinicApi,
    data,
    page,
  }) => {
    const created = await clinicApi.CreateUser('nurse');
    const admin = await clinicApi.As('admin');
    const loginPage = new LoginPage(page);
    await loginPage.Open();
    await loginPage.SignInAs(created);
    await new DashboardPage(page).ExpectShellVisible();
    const deactivated = await admin.Post(`/users/${created.id}/deactivate`);
    expect(deactivated.ok).toBe(true);
    await page.reload();
    await loginPage.ExpectFormVisible();
    await loginPage.SubmitCredentials(created.username, created.password);
    await loginPage.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
  });
});
