# Page Object Model and data design (`testing/automation/`)

| Layer | Files | Rule |
|---|---|---|
| Page objects (`src/pages/`) | AccountPage, AppointmentsPage, AuditPage, BasePage, BillingPage, DashboardPage, InventoryPage, InvoiceEditorPage, LabOrdersPage, LoginPage, PatientDetailPage, PatientListPage, PatientRegisterPage, PrescriptionPage, QueuePage, ReportsPage, SettingsPage, UsersPage, VisitsPage, VisitWorkspacePage | locators and actions only; no assertions |
| Components (`src/components/`) | data-table, modal, nav-menu, toast | widgets reused by several pages |
| Fixtures (`src/fixtures/`) | role and page fixtures | a test asks for a role or a page, never for raw credentials |
| API helper (`src/api/`) | typed client for data preparation and clean-up | never used to assert the product behaviour |
| Setup (`src/setup/global-setup.ts`) | migrates and seeds a temporary `DATA_DIR`, starts the built app on port 4191, stops it afterwards | the demo database is never touched |
| Utilities (`src/utils/`) | unique names and phone numbers, appointment slot finder | no fixed sleeps anywhere |
| Data (`testdata/data.json`, `src/data/DataProvider.ts`, `src/data/data-schema.ts`) | one file for users, passwords, UI labels, messages, limits, navigation and report lists, thresholds | validated at load time with a schema |
| Specs (`tests/**/*.spec.ts`) | 21 files, one per feature area (including security, ux-accessibility, module-gaps, data-driven and smoke) | each test title carries its TC id and story tags (for example `@US-BIL-002`) |

## Projects in `playwright.config.ts`
- `chromium`: all normal specs, parallel where safe.
- `disruptive`: the module-disable spec (disables then re-enables a module), runs last and alone so it cannot break other tests.

## Single data.json
To change a password, message or limit, edit `testing/automation/testdata/data.json` once. Passwords are not written to logs or reports. The demo passwords in this file match `docs/credentials.md` and the seed (`src/modules/auth/data/demo-accounts.ts`).

## Conventions
camelCase variables, PascalCase functions and methods, kebab-case files for components, one responsibility per file; role, label or test-id locators; web-first assertions; every test independent (own data through the API helper).
