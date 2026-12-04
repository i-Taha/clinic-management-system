import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { DashboardPage } from '../src/pages/DashboardPage';
import { PatientListPage } from '../src/pages/PatientListPage';
import { PatientRegisterPage } from '../src/pages/PatientRegisterPage';
import { RunAxeRules, RunAxeScan } from '../src/utils/axe-helper';

interface UxChecks {
  zoom200Viewport: { width: number; height: number };
  focusSteps: number;
  registerFocusOrder: string[];
  contrastPages: string[];
  transitionMinMs: number;
  transitionMaxMs: number;
  reducedMotionMaxMs: number;
}
const data = DataProvider.Instance();
const ux = data.Get<UxChecks>('uxChecks');
const viewports = data.GetEnvironment().viewports;

test.describe('Keyboard, announcements, contrast, motion and responsive layout @a11y @G-24 @US-TS-006', () => {
  test('TC-ACC-003 login and patient registration can be completed with the keyboard alone in a logical order @regression @a11y', async ({
    data: testData,
    loginPage,
    page,
  }) => {
    await loginPage.Open();
    await loginPage.TabThroughForm();
    await loginPage.ExpectUsernameFocusedAfterReload();
    const user = testData.GetUser('receptionist');
    await loginPage.FillCredentials(user.username, user.password);
    await page.keyboard.press('Enter');
    await new DashboardPage(page).ExpectShellVisible();
    const register = new PatientRegisterPage(page);
    await register.Open();
    await register.ExpectHeading('Register patient');
    const order = await register.FocusOrderLabels(ux.focusSteps + 20);
    let last = -1;
    for (const label of ux.registerFocusOrder) {
      const position = order.findIndex((entry, index) => index > last && entry === label);
      expect(position, `"${label}" is reachable by Tab after the previous field`).toBeGreaterThan(last);
      last = position;
    }
    expect(order.some((entry) => entry.includes('Register patient')), 'the submit button is reachable by Tab').toBe(true);
  });

  test('TC-ACC-004 empty required fields are announced in a live region and linked to their inputs @regression @a11y', async ({ asReceptionist, page }) => {
    void asReceptionist;
    const register = new PatientRegisterPage(page);
    await register.Open();
    await register.Submit();
    await register.ExpectErrorsAnnounced();
    expect(await register.FieldsWithoutLinkedError(ux.registerFocusOrder.filter((label) => label !== 'Phone *'))).toEqual([]);
  });

  test('TC-ACC-004 the empty required Phone field is announced and linked like the other required fields @regression @a11y', async ({ asReceptionist, page }) => {
    test.fixme(true, 'BUG-007: the empty Phone field shows no inline error and is not marked aria-invalid');
    void asReceptionist;
    const register = new PatientRegisterPage(page);
    await register.Open();
    await register.Submit();
    expect(await register.FieldsWithoutLinkedError(['Phone *'])).toEqual([]);
  });

  test('TC-ACC-005 text and controls meet the colour-contrast ratio on the main screens @regression @a11y', async ({ data: testData, page, signInAs }) => {
    const violations: string[] = [];
    let signedIn = false;
    for (const name of ux.contrastPages) {
      if (name === 'Home') await page.goto(testData.GetPagePath('Home'));
      else {
        if (!signedIn) await signInAs('admin');
        signedIn = true;
        await page.goto(testData.GetPagePath(name));
      }
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      violations.push(...(await RunAxeRules(page, ['color-contrast'])).map((entry) => `${name}: ${entry.help} (${entry.nodes} nodes)`));
    }
    expect(violations).toEqual([]);
  });

  test('TC-ACC-006 with prefers-reduced-motion the login and patient screens run no animation or transition @regression @a11y', async ({ loginPage, page, signInAs }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loginPage.Open();
    await loginPage.ExpectFormVisible();
    expect(Math.max(0, ...(await loginPage.MotionDurationsMs()))).toBeLessThanOrEqual(ux.reducedMotionMaxMs);
    await signInAs('receptionist');
    const list = new PatientListPage(page);
    await list.Open();
    await list.ExpectHeading('Patients');
    expect(Math.max(0, ...(await list.MotionDurationsMs()))).toBeLessThanOrEqual(ux.reducedMotionMaxMs);
  });

  test('TC-ACC-007 at 200 percent zoom (half-width viewport) the main screens need no sideways scrolling and stay operable @regression @a11y', async ({
    page,
    signInAs,
  }) => {
    await page.setViewportSize(ux.zoom200Viewport);
    const dashboard = await signInAs('receptionist');
    await dashboard.ExpectShellVisible();
    await dashboard.ExpectNoHorizontalScroll();
    const list = new PatientListPage(page);
    await list.Open();
    await list.ExpectHeading('Patients');
    await list.ExpectNoHorizontalScroll();
    const register = await list.OpenRegister();
    await register.ExpectNoHorizontalScroll();
    await register.Submit();
    await register.ExpectErrorsAnnounced();
  });

  for (const viewport of viewports) {
    test(`TC-TS-013 the shell is usable without sideways scrolling at ${viewport.name} (${viewport.width}x${viewport.height}) @regression @a11y`, async ({ page, signInAs }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const dashboard = await signInAs('admin');
      await dashboard.ExpectShellVisible();
      await dashboard.ExpectNoHorizontalScroll();
      await dashboard.navMenu.GoTo('Patients');
      await dashboard.ExpectHeading('Patients');
      await dashboard.ExpectNoHorizontalScroll();
    });
  }

  test('TC-TS-014 the signed-in shell honours the reduced-motion setting @regression @a11y', async ({ page, signInAs }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const dashboard = await signInAs('admin');
    await dashboard.ExpectShellVisible();
    expect(Math.max(0, ...(await dashboard.MotionDurationsMs()))).toBeLessThanOrEqual(ux.reducedMotionMaxMs);
  });

  test('TC-TS-015 every transition in the shell lasts between 150 and 250 ms @regression @a11y', async ({ page, signInAs }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const dashboard = await signInAs('admin');
    await dashboard.ExpectShellVisible();
    const durations = await dashboard.MotionDurationsMs('transition');
    expect(durations.length, 'the shell defines at least one transition').toBeGreaterThan(0);
    for (const duration of durations) {
      expect(duration).toBeGreaterThanOrEqual(ux.transitionMinMs);
      expect(duration).toBeLessThanOrEqual(ux.transitionMaxMs);
    }
  });

  test('TC-TS-025 the shell navigation and header have no serious or critical axe violations @regression @a11y', async ({ page, signInAs }) => {
    const dashboard = await signInAs('doctor');
    await dashboard.ExpectShellVisible();
    await expect(page.getByText('Loading')).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    expect(await RunAxeScan(page)).toEqual([]);
  });
});
