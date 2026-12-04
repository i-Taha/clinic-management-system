# Defect management process

Generated from files on 2026-12-04. Sources: `CLINIC\bugs\bug-log.md` (severity scale, lifecycle, entry template), `CLINIC\bugs\known-issues-and-risks.md`, `CLINIC\planning\reviews\independent-review-1.md`, `CLINIC\planning\module-reports\{E2E-1,FIX-1,FIX-2,PERF-1}.md`, `CLINIC\planning\sprint-reports.md`. No external issue tracker is used; defects live in the repository files below.

## 1. Where defects are recorded

| Place | What goes there | State today |
|-------|-----------------|-------------|
| `bugs/bug-log.md` | every confirmed product defect found by any agent, logged immediately (not batched): steps, expected and actual result, evidence, linked test case and requirement, status, owner, root cause and fix, regression test, verified by | 6 bugs (BUG-001..006) |
| `bugs/known-issues-and-risks.md` | limitations and anticipated risks (KI), performance findings (PERF) and open review findings (REV1); promoted to the bug log when one turns into a defect | 22 KI, 7 PERF, 4 REV1 |
| `bugs/evidence/` | screenshots and traces referenced by bug entries | BUG-004, BUG-005 screenshots |
| `planning/reviews/independent-review-1.md` | independent review findings F-01..F-19 with severity, evidence and a "Remediation status" table | 19 findings |
| `planning/module-reports/*.md` | per-pass reports; each lists "Defects / risks found" | E2E-1, PERF-1, FIX-1, FIX-2 |

## 2. Severity, priority and lifecycle

Severity: Critical (PHI exposure, security bypass, data loss or corruption, audit integrity broken, app cannot start), High (major feature unusable, no workaround, wrong money or clinical data), Medium (feature impaired, workaround exists), Low (cosmetic or minor). Priority: P1 fix this sprint, P2 next sprint, P3 backlog. Critical or High open defects block release.

Lifecycle: New, Open, In-fix, Fixed, Verified, Closed (or Won't fix / Duplicate, with approval).

## 3. How defects are found

1. Developer checks while building: browser check of the built app and script runs (BUG-001..003, Sprint 0).
2. Automated tests: the Playwright E2E pass (E2E-1) found BUG-004..006; each was recorded with evidence and the test was marked `test.fixme` with a link to the bug so the suite stayed green and the defect stayed visible. Vitest runs act as the regression net (no defect is attributed to them in the logs).
3. Load and stress tests (PERF-1): PERF-01..PERF-07, logged first in the known-issues file as "candidates for bug-log once triaged".
4. Independent review by a reviewer and security expert who did not build the product (F-01..F-19), read-only, with static checks and dynamic attack tests on a throw-away instance.
5. Fix work itself can reveal defects (FIX-2 found two).

## 4. Triage, fix and verification flow

1. **Log**: the finder writes the entry (template in `bug-log.md`) at once, with severity, priority and evidence path.
2. **Triage**: severity and priority are confirmed; a finding that is a limitation rather than a defect goes to the known-issues file; duplicates are linked to the existing entry instead of re-logged.
3. **Fix in a sprint**: the Developer fixes the root cause (not the test), adds a regression test (unit, API or Playwright), and runs the gates: `tsc`, lint (0 errors), dependency check, `npm test`, build, `npm run test:ui` (recorded in FIX-1 and FIX-2).
4. **Mark**: bug status becomes Fixed with the date; the `test.fixme` is removed; the bug log, known-issues file and review "Remediation status" table are updated.
5. **Verify**: a second person (Tester or Reviewer) re-tests and sets Verified, then Closed. Findings the owner decides not to fix (for example F-02, DPAPI) stay Open with an explicit "not attempted" note and need a recorded human decision.
6. **Report**: counts feed the test execution report and the quality dashboard.

Sprint timeline: Sprint 0 (BUG-001..003 found and closed), E2E-1 (BUG-004..006 found 2026-11-14), PERF-1 (2026-11-14/15), independent review 1 (2026-11-15), FIX-1 (BUG-004..006, PERF-01/02/05/06 fixed 2026-11-15), FIX-2 (F-01, 03, 04, 05, 06, 07, 16 fixed 2026-11-15).

## 5. Rules

- A reviewer never reviews its own work; the independent review did not edit product files.
- Fixes must keep security properties (PBKDF2 iterations, RBAC, audit, encryption) unchanged.
- No fixed sleeps or weakened assertions to make a test pass.
- Synthetic data only; no PHI in evidence, logs or bug entries.

## 6. Definition of done for a defect

Reproduced with steps and evidence; severity and priority set; fix recorded with the commit (the six current bugs show "uncommitted"); regression test added or reason stated; re-test by someone other than the fixer; status Verified, then Closed; bug log, traceability matrix and reports updated. Not yet met for BUG-004..006 (verification pending) and for the fixes of F-01, F-03, F-06 (covered by unit and API tests, not re-run against a live build).
