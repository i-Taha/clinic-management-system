import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';

const data = DataProvider.Instance();

test.describe('Role-based access control in the UI @rbac @US-AUT-002 @FR-AUT-002', () => {
  for (const key of data.GetUserKeys()) {
    const user = data.GetUser(key);

    test(`TC-AUT-006 ${user.role} sees exactly the permitted navigation items @smoke @regression`, async ({ signInAs }) => {
      const dashboard = await signInAs(key);
      await dashboard.navMenu.ExpectItems(data.GetNavForRole(user.role));
    });

    const forbidden = data.GetData().rbac.forbiddenRoutes[user.role] ?? [];
    for (const route of forbidden) {
      test(`TC-AUT-008 ${user.role} opening ${route} by URL sees the restricted page @regression`, async ({
        signInAs,
        page,
      }) => {
        const dashboard = await signInAs(key);
        await dashboard.OpenRoute(route);
        await dashboard.ExpectAccessRestricted();
        await expect(page.getByRole('table')).toHaveCount(0);
      });
    }
  }

  test('TC-AUT-007 a receptionist calling the user-management API is refused with 403 @regression @sec', async ({
    clinicApi,
  }) => {
    const receptionist = await clinicApi.As('receptionist');
    const response = await receptionist.Get('/users');
    expect(response.status).toBe(403);
    expect(response.errorCode).toBe('FORBIDDEN');
  });

  test('TC-AUT-009 every protected endpoint answers 401 without a session @regression @sec', async ({ request }) => {
    const { apiBase } = data.GetEnvironment();
    for (const endpoint of data.Get<string[]>('rbac.protectedEndpoints')) {
      const response = await request.get(`${apiBase}${endpoint}`);
      expect(response.status(), endpoint).toBe(401);
    }
  });
});

test.describe('Dashboards per role @rbac @dashboard @US-RPT-001', () => {
  const dashboards = data.GetData().rbac.dashboardByRole;
  for (const key of data.GetUserKeys()) {
    const user = data.GetUser(key);
    const widgets = dashboards[user.role];
    if (widgets) {
      test(`TC-RPT-001 ${user.role} dashboard shows the role widgets @regression`, async ({ signInAs }) => {
        const dashboard = await signInAs(key);
        await dashboard.ExpectWidgets(widgets);
        await dashboard.ExpectWidgetsAvailable();
      });
    }
  }

  test('TC-RPT-001 a role without the dashboard permission lands on its first menu entry and has no Dashboard link @regression', async ({
    signInAs,
    page,
    data: testData,
  }) => {
    const noDashboard = testData.Get<string[]>('rbac.noDashboardRoles');
    expect(noDashboard).toContain(testData.GetUser('nurse').role);
    const dashboard = await signInAs('nurse');
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
    await expect(page).toHaveURL((url) => url.pathname === testData.GetPagePath('Patients'));
    await dashboard.OpenRoute(testData.GetPagePath('Dashboard'));
    await dashboard.ExpectAccessRestricted();
  });
});
