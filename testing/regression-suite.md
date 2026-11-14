# Regression Suite Definition

Status: DRAFT. The suites are defined by tags in Playwright/Vitest and by priority of test cases.

## 1. Suites
| Suite | Selection | Runs | Target duration |
|-------|-----------|------|-----------------|
| Smoke | Tag `@smoke`: TC-AUT-001 (login), register patient, book appointment, visit + sign, invoice + cash payment, dispense, logout, health check | Every PR / after every start | < 3 min |
| Sprint regression | All P1 cases of completed sprints | End of each sprint | < 20 min |
| Full regression | All automated cases (unit, API, UI), a11y, security automation | Nightly + Sprint 6/7 | < 60 min |
| Security regression | `@security` cases + dependency and secret scans | Each release candidate | < 15 min |
| Performance regression | PF-01..PF-06 load profile | Sprint 6, release candidate | ~20 min |
| Deployment regression | TC-DEP cases | Release candidate | manual + script |

## 2. Rules
- Every fixed defect adds at least one case here (Defect -> TC link recorded in `bugs/bug-log.md`).
- A failing smoke test blocks merge. A failing regression test must be triaged within the sprint.
- Quarantine: a flaky test may be quarantined (tag `@quarantine`) for at most one sprint with an open defect.
- The suite list is reviewed at each retrospective.

## 3. Regression-added cases
| Defect | Added test case | Sprint | Suite |
|--------|-----------------|--------|-------|
| (none yet) | | | |
