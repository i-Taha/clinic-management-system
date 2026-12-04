# Demo script (about 20 minutes)

Before you start, go through `demo-checklist.md`.

## Part 1: the application (about 10 minutes)
**Shortcut for clients and investors:** sign in once as `demo` (password in the credentials file). This showcase account can open every module and use every function, so you can tour the whole system without switching users. It shows a banner saying it is for demonstration only. The steps below use the role accounts to show who can do what; to show a refund approval (it needs a second person) approve it as `admin`.

1. **Start:** double-click `START-CLINIC-DEMO.bat`. The browser and the credentials file open. Say: one process, nothing else to install, patient fields are encrypted, it only listens on this PC.
2. **Administrator** (`admin`): open Users and the role list; open Settings (modules, backup); open the Audit log and run the integrity check. Say: the administrator has no clinical access.
3. **Receptionist** (`reception1`): register a patient with an invalid date of birth to show validation, then with valid data; book an appointment; show the queue and check-in.
4. **Doctor** (`doctor1`): open the visit, enter the chief complaint and a diagnosis, sign the note; try to edit the signed note (refused, addendum only). Prescribe a drug and show that the allergy warning is advisory.
5. **Pharmacist** (`pharmacist1`): dispense the prescription and watch the stock drop; show the low-stock flag.
6. **Billing** (`billing1`): create the invoice for the visit, record a partial and then a full payment (the card payment is labelled SIMULATED).
7. **Role check:** sign in as `nurse1` and show that Users and Billing are not available.

## Part 2: the AI-driven testing workflow (about 10 minutes)
1. **Specifications:** open `deliverables\01-specifications\user-stories.md`; show one story and its acceptance criteria.
2. **AI test design:** open `deliverables\02-ai-test-design\test-scenarios.md` and one module's test cases; explain how the tester agent derived them from the acceptance criteria.
3. **Traceability:** open `deliverables\03-traceability\RTM.md` and follow one requirement to its story, test case, automated test and result. Mention `coverage-summary.md` for the honest gaps.
4. **Automation framework:** open `deliverables\04-automation-framework\pom-and-data-design.md`; show a page object in `testing\automation\src\pages\` and the single `testdata\data.json`.
5. **Run a short automated check live (about 1 minute):**
   ```bash
   npx playwright test --config testing/automation/playwright.config.ts --grep "@smoke"
   ```
   (needs `npm run build` done once and about 1 GB free RAM). The full suite is `npm run test:ui` (about 6 minutes).
6. **Execution report and dashboard:** open `deliverables\07-test-execution\execution-report.md`, then `deliverables\09-quality-dashboard\dashboard.html` in the browser (coverage, pass rate, failures, defects).
7. **Defect management:** open `deliverables\08-defect-management\defect-analysis.md`: what was found, by which activity, what is fixed and what remains.
8. **Agents and orchestration:** open `deliverables\05-ai-agents\collaboration.md` (the diagram) and `deliverables\06-orchestration\README.md` (the workflow that ran).

## Closing points
Educational project with synthetic data. Be open about the gaps listed in `README.md`.
