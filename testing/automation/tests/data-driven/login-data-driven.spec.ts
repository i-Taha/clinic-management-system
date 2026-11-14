import { test } from '../../src/fixtures/auth-fixtures';
import { DataProvider } from '../../src/data/DataProvider';

// Data-driven skeleton: one generated test per row of data.json. Add rows in the JSON, not here.
const data = DataProvider.Instance();

test.describe('Login data-driven @auth @regression @needs-aut', () => {
  for (const key of data.GetUserKeys()) {
    const user = data.GetUser(key);
    test.fixme(`${user.role} can sign in and sees role navigation @needs-aut @FR-AUTH-001`, async ({
      signInAs,
    }) => {
      const dashboard = await signInAs(key);
      await dashboard.ExpectSignedInAs(user.displayName, user.role);
      await dashboard.navMenu.ExpectContainsItems(data.GetNavForRole(user.role));
    });
  }

  test.fixme('rejected credentials show the generic error @needs-aut @FR-AUTH-002', async ({ loginPage }) => {
    const unknown = data.GetData().invalidCredentials.unknownUser;
    await loginPage.Open();
    await loginPage.SubmitCredentials(unknown.username, unknown.password);
    await loginPage.ExpectErrorMessage(data.GetMessage('auth.invalidCredentials'));
  });
});

test.describe('Data validation @TS-007', () => {
  test('every page in pages.list has an absolute path', async () => {
    for (const entry of data.GetData().pages.list) {
      test.expect(entry.path.startsWith('/')).toBe(true);
    }
  });
});
