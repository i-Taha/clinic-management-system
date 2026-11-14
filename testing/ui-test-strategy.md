# UI Test Strategy (Playwright + TypeScript + Page Object Model)

Mandatory stack: **Playwright (TypeScript)**, Page Object Model, data-driven from the **single** file `testing/automation/testdata/data.json`.

## 1. Folder layout
```
testing/automation/
  playwright.config.ts
  package.json / tsconfig.json
  testdata/data.json                 SINGLE source of all test data
  src/
    data/
      DataProvider.ts                typed loader + schema validation of data.json
      data-schema.ts                 Zod schema of data.json
    pages/                           one class per page (login-page.ts, patient-list-page.ts ...)
    components/                      shared widgets (data-table.ts, modal.ts, toast.ts, nav-menu.ts, date-picker.ts)
    fixtures/                        auth fixtures (asReceptionist, asDoctor ...), test seeding fixture
    api/                             API clients (see API strategy)
    utils/                           ClockHelper, AxeHelper, DbInspector (test hook), Logger
  tests/
    auth.spec.ts patients.spec.ts appointments.spec.ts visits.spec.ts prescriptions.spec.ts
    billing.spec.ts inventory.spec.ts reports.spec.ts audit.spec.ts settings.spec.ts
    security.spec.ts accessibility.spec.ts isolation.spec.ts e2e-journeys.spec.ts
```

## 2. Naming rules (same as the app)
Variables/properties camelCase; **methods PascalCase** (`OpenNewPatientForm()`, `FillPatientForm(patient)`, `ExpectToastMessage(key)`); classes PascalCase; files kebab-case.

## 3. Page Object rules
- A page object exposes **intent-level methods**, hides locators, returns other page objects on navigation, and never contains assertions about business data (small `Expect...` helpers allowed for UI state).
- Locators: `getByRole`, `getByLabel`, `getByTestId` (`data-testid` agreed with developers); no brittle CSS/XPath.
- No `waitForTimeout`; use web-first assertions (`expect(locator).toBeVisible()`), auto-wait, `waitForResponse` for API-bound actions.
- Components used by several pages live in `components/`.

## 4. Data-driven rules (critical)
1. **All** URLs, credentials (demo), people, dates offsets, amounts, expected messages, timeouts, boundary values come from `data.json`. **Changing a value there is enough; nothing is duplicated in specs or page objects.**
2. `DataProvider.ts` loads the file once, validates it with `data-schema.ts` (Zod) and fails fast with the failing JSON path in the error (TC-TS-xxx, TS-007).
3. API: `DataProvider.Get<T>('patients.valid[0]')`-style typed accessors and helper methods (`GetUser('doctor')`, `GetMessage('auth.invalidCredentials')`, `ResolveDate(daysFromToday)`).
4. A static scan (script `npm run scan:hardcoded`) fails CI when a literal from `data.json` appears in `tests/`, `pages/`, `components/`.
5. Message texts live only in `data.json.messages`; tests pass a key, not text.
6. Parameterized tests iterate arrays in `data.json` (`patients.invalid[*]`, `visits.vitals.boundary[*]`, `securityPayloads.*`).

## 5. Tags and selection
`@smoke` (login, register patient, book, visit, invoice, dispense, logout), `@regression`, `@P1/@P2/@P3`, module tags, requirement tags `@FR-xxx`, `@security`, `@a11y`, `@isolation`, `@e2e`. Run examples: `npx playwright test --grep @smoke`.

## 6. Isolation and speed
Each test creates data via seeding API; unique suffix per run; no order dependence; `workers` from `data.json.environment.workers`; storage-state per role created once in `globalSetup`; retries: 1 in CI, 0 locally; flaky tests are quarantined with a defect.

## 7. Accessibility
`@axe-core/playwright` runs on every page listed in `data.json.pages.list`; fail on serious/critical; keyboard-only journeys for login and registration; `prefers-reduced-motion` emulation; 200% zoom check.

## 8. Journeys (E2E)
J1 receptionist registers patient, books appointment; J2 check-in, nurse vitals, doctor note + diagnosis + prescription + sign; J3 billing clerk invoices and takes payment; J4 pharmacist dispenses and stock drops; J5 admin reports, audit view and integrity check; J6 backup and restore; J7 module isolation (disable inventory).

## 9. Reports
HTML report (`playwright-report/`), traces on first retry, screenshots/videos on failure; JUnit XML for CI; paths recorded in the execution report.

## 10. Install and run (see `docs/software-requirements.txt` for full steps)
```powershell
cd testing\automation
npm install
npx playwright install chromium
npx playwright test --grep @smoke
npx playwright show-report
```
Application must be started first (`scripts\start-clinic.bat`) or use Playwright `webServer` config that launches it with `NODE_ENV=test`.

## 11. Definition of done for UI automation of a story
Page objects created/updated, spec with tags, data in `data.json`, no hard-coded values (scan passes), runs green 3 times in a row, a11y check added when a new page appears.
