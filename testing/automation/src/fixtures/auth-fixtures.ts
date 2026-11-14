import { test as base, type Page } from '@playwright/test';
import { ClinicApi } from '../api/clinic-api';
import { DataProvider } from '../data/DataProvider';
import type { UserData, UserKey } from '../data/data-schema';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';
import { ConsoleCollector } from '../utils/console-collector';

type RoleSession = (role: UserKey) => Promise<DashboardPage>;
type CredentialSession = (user: Pick<UserData, 'username' | 'password'>) => Promise<DashboardPage>;

interface Fixtures {
  data: DataProvider;
  loginPage: LoginPage;
  consoleCollector: ConsoleCollector;
  /** REST helper used to PREPARE data only (patients, visits, stock ...). */
  clinicApi: ClinicApi;
  /** Signs in through the UI as the given data.json user and returns the dashboard page object. */
  signInAs: RoleSession;
  /** Signs in through the UI with explicit credentials (users created by a test). */
  signInWith: CredentialSession;
  asAdmin: DashboardPage;
  asDoctor: DashboardPage;
  asNurse: DashboardPage;
  asReceptionist: DashboardPage;
  asBillingClerk: DashboardPage;
  asPharmacist: DashboardPage;
}

async function SignIn(page: Page, user: Pick<UserData, 'username' | 'password'>): Promise<DashboardPage> {
  const loginPage = new LoginPage(page);
  await loginPage.Open();
  await loginPage.SignInAs(user);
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
  clinicApi: async ({}, use, testInfo) => {
    const api = new ClinicApi(testInfo.workerIndex);
    // Every preparation call releases its API sessions when it returns: the app allows only 3 concurrent
    // sessions per user and tests also hold UI sessions for the same demo users.
    const scoped = new Proxy(api, {
      get(target, property, receiver) {
        const member: unknown = Reflect.get(target, property, receiver);
        if (typeof member !== 'function' || ['As', 'Release', 'Dispose', 'NextSlot'].includes(String(property))) return member;
        return async (...args: unknown[]): Promise<unknown> => {
          try {
            return await (member as (...inner: unknown[]) => Promise<unknown>).apply(target, args);
          } finally {
            await target.Release();
          }
        };
      },
    });
    await use(scoped);
    await api.Dispose();
  },
  signInAs: async ({ page, data }, use) => {
    await use((role: UserKey) => SignIn(page, data.GetUser(role)));
  },
  signInWith: async ({ page }, use) => {
    await use((user) => SignIn(page, user));
  },
  asAdmin: async ({ signInAs }, use) => use(await signInAs('admin')),
  asDoctor: async ({ signInAs }, use) => use(await signInAs('doctor')),
  asNurse: async ({ signInAs }, use) => use(await signInAs('nurse')),
  asReceptionist: async ({ signInAs }, use) => use(await signInAs('receptionist')),
  asBillingClerk: async ({ signInAs }, use) => use(await signInAs('billingClerk')),
  asPharmacist: async ({ signInAs }, use) => use(await signInAs('pharmacist')),
});

export { expect } from '@playwright/test';
