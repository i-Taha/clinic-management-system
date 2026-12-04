import { test, expect } from '../src/fixtures/auth-fixtures';
import { LoginPage } from '../src/pages/LoginPage';
import { UsersPage } from '../src/pages/UsersPage';
import { DashboardPage } from '../src/pages/DashboardPage';
import { UniqueLetters } from '../src/utils/unique';

test.describe('User management (Admin) @users @US-AUT-003 @FR-AUT-003', () => {
  test('TC-AUT-010 the admin creates a user through the form and the new user can sign in @smoke @regression', async ({
    asAdmin,
    data,
    page,
    browser,
  }) => {
    void asAdmin;
    const flow = data.Get<{ newUserBase: string; displayName: string; role: string; tempPassword: string }>('userFlow');
    const username = `${flow.newUserBase}${UniqueLetters()}`;
    const users = new UsersPage(page);
    await users.Open();
    const form = await users.OpenAddUser();
    await form.FillAndSubmit({ username, displayName: flow.displayName, role: flow.role, password: flow.tempPassword });
    await expect(page).toHaveURL(/\/users\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1, name: flow.displayName })).toBeVisible();
    await users.Open();
    await users.SearchFor(username);
    await users.ExpectUserListed(username, 'Active');

    const context = await browser.newContext({ baseURL: process.env.UI_BASE_URL ?? data.GetEnvironment().baseUrl });
    const newPage = await context.newPage();
    const login = new LoginPage(newPage);
    await login.Open();
    await login.SignInAs({ username, password: flow.tempPassword });
    await new DashboardPage(newPage).ExpectShellVisible();
    await context.close();
  });

  test('TC-AUT-015 username and password rules are validated @regression @boundary', async ({ asAdmin, data, page }) => {
    void asAdmin;
    const flow = data.Get<{ invalidUsername: string; shortPassword: string; displayName: string; role: string }>('userFlow');
    const bounds = data.Get<{ tooShort: string; tooLong: string }>('boundaries.username');
    const users = new UsersPage(page);
    await users.Open();
    const form = await users.OpenAddUser();
    await form.FillAndSubmit({ username: bounds.tooShort, displayName: flow.displayName, role: flow.role, password: flow.shortPassword });
    await form.ExpectFieldError('Use 3 to 32 characters.');
    await form.ExpectFieldError('Use at least 12 characters.');
    await form.FillAndSubmit({ username: bounds.tooLong, displayName: flow.displayName, role: flow.role, password: flow.shortPassword });
    await form.ExpectFieldError('Use 3 to 32 characters.');
    await form.FillAndSubmit({ username: flow.invalidUsername, displayName: flow.displayName, role: flow.role, password: flow.shortPassword });
    await form.ExpectFieldError('Letters, digits, dot, underscore and hyphen only.');
  });

  test('TC-AUT-011 a duplicate username is refused @regression', async ({ asAdmin, clinicApi, data, page }) => {
    void asAdmin;
    const existing = await clinicApi.CreateUser('nurse');
    const flow = data.Get<{ displayName: string; role: string; tempPassword: string }>('userFlow');
    const users = new UsersPage(page);
    await users.Open();
    const form = await users.OpenAddUser();
    await form.FillAndSubmit({ username: existing.username, displayName: flow.displayName, role: flow.role, password: flow.tempPassword });
    await expect(page.getByRole('main').getByText(data.GetMessage('users.duplicateUsername'), { exact: false }).first()).toBeVisible();
  });

  test('TC-AUT-012 the admin deactivates a user, who then cannot sign in @regression', async ({
    asAdmin,
    clinicApi,
    data,
    page,
    browser,
  }) => {
    void asAdmin;
    const created = await clinicApi.CreateUser('pharmacist');
    const users = new UsersPage(page);
    await users.Open();
    await users.SearchFor(created.username);
    const detail = await users.OpenUser(created.username);
    await detail.Deactivate();
    await detail.ExpectDeactivated();
    const context = await browser.newContext({ baseURL: process.env.UI_BASE_URL ?? data.GetEnvironment().baseUrl });
    const otherPage = await context.newPage();
    const login = new LoginPage(otherPage);
    await login.Open();
    await login.SignInAs(created);
    await login.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
    await context.close();
  });

  test('TC-AUT-010 the users list can be searched and filtered by role @regression', async ({ asAdmin, clinicApi, page, data }) => {
    void asAdmin;
    const created = await clinicApi.CreateUser('nurse');
    const users = new UsersPage(page);
    await users.Open();
    await users.SearchFor(created.username);
    await users.ExpectUserListed(created.username, 'Active');
    await users.SearchFor(data.GetUser('doctor').username);
    await expect(users.table.RowContaining(created.username)).toHaveCount(0);
    await users.ExpectUserListed(data.GetUser('doctor').username, 'Active');
  });

  test('TC-AUT-014 non-admin roles cannot open user management @regression @rbac', async ({ asReceptionist, page, data }) => {
    await asReceptionist.OpenRoute(data.GetPagePath('Users'));
    await asReceptionist.ExpectAccessRestricted();
    await expect(page.getByRole('link', { name: 'Add user' })).toHaveCount(0);
  });
});
