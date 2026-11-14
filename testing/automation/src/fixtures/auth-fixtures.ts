import { test as base, type Page } from '@playwright/test';
import { DataProvider } from '../data/DataProvider';
import type { UserKey } from '../data/data-schema';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';
import { ConsoleCollector } from '../utils/console-collector';

type RoleSession = (role: UserKey) => Promise<DashboardPage>;

interface Fixtures {
  data: DataProvider;
  loginPage: LoginPage;
  consoleCollector: ConsoleCollector;
  /** Signs in through the UI as the given data.json user and returns the dashboard page object. */
  signInAs: RoleSession;
  asAdmin: DashboardPage;
  asDoctor: DashboardPage;
  asNurse: DashboardPage;
  asReceptionist: DashboardPage;
  asBillingClerk: DashboardPage;
  asPharmacist: DashboardPage;
}

async function SignIn(page: Page, data: DataProvider, role: UserKey): Promise<DashboardPage> {
  const loginPage = new LoginPage(page);
  await loginPage.Open();
  await loginPage.SignInAs(data.GetUser(role));
  const dashboard = new DashboardPage(page);
  await dashboard.ExpectShellVisible();
  return dashboard;
}

export const test = base.extend<Fixtures>({
  data: async ({}, use) => {
    await use(DataProvider.Instance());
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  consoleCollector: async ({ page }, use) => {
    await use(new ConsoleCollector(page));
  },
  signInAs: async ({ page, data }, use) => {
    await use((role: UserKey) => SignIn(page, data, role));
  },
  asAdmin: async ({ signInAs }, use) => use(await signInAs('admin')),
  asDoctor: async ({ signInAs }, use) => use(await signInAs('doctor')),
  asNurse: async ({ signInAs }, use) => use(await signInAs('nurse')),
  asReceptionist: async ({ signInAs }, use) => use(await signInAs('receptionist')),
  asBillingClerk: async ({ signInAs }, use) => use(await signInAs('billingClerk')),
  asPharmacist: async ({ signInAs }, use) => use(await signInAs('pharmacist')),
});

export { expect } from '@playwright/test';
