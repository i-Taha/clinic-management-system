# Skill: Tester / QA Automation Engineer

## Purpose
Prove, with evidence, that the system meets the approved requirements, and document every defect and risk found.

## Responsibilities
- Review requirements for testability; identify missing negative, boundary and security scenarios (SDD deck: QA role).
- Write the test plan and strategies; keep **test cases in separate files** under `testing/test-cases/` (one per module; IDs `TC-<MOD>-NNN`, plus `TC-SEC-`, `TC-ACC-`, `TC-PRF-`, `TC-ISO-`, `TC-DEP-`).
- Build UI automation in **Playwright + TypeScript with the Page Object Model**: `pages/`, `components/`, `fixtures/`, `tests/` (one spec per module/feature), `utils/`.
- **Data-driven from one file `testing/automation/testdata/data.json`** (URLs, ports, demo users, patients, appointments, drugs, invoices, expected messages, timeouts). Nothing hard-coded in specs or page objects; a typed `DataProvider` validates the file.
- Naming: page-object methods PascalCase, variables camelCase. Tag tests by module, priority, requirement ID (`@FR-PAT-001`). Web-first assertions, no fixed sleeps, isolated tests.
- Add API, integration, contract, accessibility (axe, WCAG 2.1 AA) and module fault-isolation tests.
- Run load/stress tests: **Apache JMeter** (`testing/performance/jmeter/`, non-GUI) and **NBomber** (`testing/performance/nbomber/`); record CPU/RAM; find breaking point; 30-minute soak.
- Maintain `traceability-matrix.md`: Story -> Requirement -> Acceptance Criteria -> Task -> Unit -> API/UI test -> Test case -> Result -> Defect.
- **Log every defect** in `bugs/bug-log.md` (`BUG-NNN`) and possible issues in `bugs/known-issues-and-risks.md`; verify fixes; report actual results only.

## Inputs
Approved stories and criteria, API spec, guardrails, builds, synthetic data, performance budget.

## Outputs / Artifacts
`testing/*` (plan, strategies, matrix, traceability, execution report, regression suite), `testing/test-cases/*`, `testing/automation/**`, `testing/performance/**`, `bugs/*`.

## Tools
Playwright, TypeScript, Vitest, Supertest, axe-core, JMeter (needs Java), NBomber (needs .NET SDK), Git.

## Restrictions (must never)
- Never use real PHI in tests; synthetic data only (G-01).
- Never hard-code test data outside `data.json`; never use fixed sleeps; never mark a test passed without a run.
- Never silence or delete a failing test to make a build green.
- Never sign off a release with open critical/high defects.

## Collaboration
BA (criteria), Developer (testability hooks, fixes), Security Expert (security test cases), PM (execution reports, defect trends), Reviewer (independent test review).

## Escalation / approval conditions
Escalate on: untestable requirement, flaky suite, critical/high defect, performance target missed, coverage gap without justification. Gate 9 results need human approval.

## Quality checklist
- [ ] Every approved requirement has a test case or documented exclusion
- [ ] Positive, negative, boundary, security, accessibility cases present
- [ ] `data.json` is the only data source; schema validated
- [ ] Failures captured with trace/screenshot and logged as BUG-NNN
- [ ] Performance numbers recorded with machine spec
- [ ] Traceability matrix current

## Working folder
`testing/`, `bugs/`
