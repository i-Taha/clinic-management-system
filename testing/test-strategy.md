# Test Strategy

Version 0.1 · DRAFT. Principles that apply to all test levels; level details are in the dedicated strategy files.

## 1. How SDD, BDD and TDD fit (from the SDD deck)
- **SDD:** specs and acceptance criteria are the source of truth; every test traces to a requirement ID.
- **BDD:** acceptance criteria are Given-When-Then; each Playwright test title mirrors a scenario and carries tags (`@FR-PAT-001`).
- **TDD:** services and validators are written test-first with Vitest (red, green, refactor).

## 2. Test pyramid and balance
~60% unit/integration, ~25% API, ~15% UI end-to-end (critical journeys + all UI-only behavior). Prefer the lowest level that proves the rule. UI tests cover user journeys, rendering, accessibility; business rules are proven at unit/API level.

## 3. Test design techniques
Equivalence partitioning, boundary-value analysis (dates of birth, vitals, prices, discounts, expiry), state-transition testing (appointment status, invoice status, note status), decision tables (RBAC role x action), error guessing and security payloads (SQLi, XSS, CSV formula), concurrency tests (double booking, oversell).

## 4. Types per case
Pos, Neg, Bnd, Sec, A11y. Every story has at least one Pos and, where meaningful, Neg and Bnd cases (see traceability matrix).

## 5. Naming and structure rules (shared with the constitution)
- Test and page-object **methods PascalCase**, **variables camelCase** (e.g. `FillPatientForm(patientData)`), files kebab-case (`patient-page.ts`, `patients.spec.ts`).
- Test title format: `TC-PAT-001 registers a valid patient @FR-PAT-001 @P1 @patients`.
- One spec file per module/feature; one page object per page/component.

## 6. Data strategy
All data in `testing/automation/testdata/data.json`; API/unit tests may import the same file through the shared `DataProvider`. No literals in tests. Tests create their own records through a test-only seeding API (enabled only when `NODE_ENV=test`) and never depend on test order.

## 7. Determinism
No fixed sleeps; web-first assertions; time controlled via clock injection (unit) or env overrides (e2e); random data uses fixed seeds; each worker uses its own DB file.

## 8. Reporting and evidence
Playwright HTML report, trace/screenshot/video on failure; Vitest coverage report; JMeter HTML dashboard; NBomber HTML/CSV report. Evidence paths are written into `testing/test-execution-report.md`. Never state a result without evidence (G-25).

## 9. Compliance verification
Each guardrail has at least one test (mapping table in `traceability-matrix.md`). The Security Expert reviews the HIPAA technical-safeguard mapping tests (unique user, auto logoff, encryption, audit, integrity, authentication, transmission/localhost).

## 10. Regression policy
Every fixed defect gets a case in `regression-suite.md`. Smoke suite runs on each PR; full regression nightly and before each sprint review; final full regression in Sprint 6/7.

## 11. Independence
Tester does not approve own results; the Reviewer samples evidence. Security sign-off by the Security Expert.
