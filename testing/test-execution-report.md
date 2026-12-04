# Test Execution Report (template)

Copy this template for each sprint/release into the section "Reports" below. Fill only with **real** results and evidence links (G-25). The first real execution is TER-001 below (E2E UI suite only; other test types are not yet executed in this report).

## Report header
| Field | Value |
|-------|-------|
| Report ID | TER-000 (template) |
| Sprint / Release | - |
| Date | - |
| Build / commit | - |
| Environment | OS, Node version, browser versions, machine specs |
| Executed by | Tester agent |
| Reviewed by | Reviewer agent / human |

## 1. Summary
| Metric | Value |
|--------|-------|
| Cases planned / executed / passed / failed / blocked / not run | - |
| Pass rate | - |
| Automation share | - |
| Requirement coverage (stories with passing P1) | - |
| Unit coverage (services) | - |
| Flaky tests | - |

## 2. Results by module
| Module | Planned | Passed | Failed | Blocked | Not run | Notes |
|--------|---------|--------|--------|---------|---------|-------|
| AUT | | | | | | |
| PAT | | | | | | |
| APT | | | | | | |
| VIS | | | | | | |
| RX | | | | | | |
| BIL | | | | | | |
| INV | | | | | | |
| RPT | | | | | | |
| AUD | | | | | | |
| SET | | | | | | |
| SEC / ACC / ISO / DEP / PRF | | | | | | |

## 3. Failed and blocked cases
| TC | Defect | Severity | Status | Notes |
|----|--------|----------|--------|-------|

## 4. Defects summary
Open/closed by severity; link to `bugs/bug-log.md`.

## 5. Security, accessibility and performance results
Security checks and sign-off; axe results; performance vs targets (link to `testing/performance/reports/summary.md`).

## 6. Evidence
Playwright report path, Vitest coverage path, JMeter/NBomber report paths, screenshots/traces.

## 7. Exit criteria assessment
Met / Not met per criterion in `test-plan.md` section 4; recommendation to the human (Gate 8/9).

## Reports
(none yet)


---

# Reports

## TER-001 - E2E UI suite (Playwright, pass E2E-1)
| Field | Value |
|-------|-------|
| Report ID | TER-001 |
| Sprint / Release | E2E-1 on the integrated build (dist/ built before the run, not rebuilt) |
| Date | 2026-11-15 |
| Build / commit | working tree (no git used); package version 0.1.0 |
| Environment | Windows 11, Node 24, Playwright 1.65 Chromium, 2 workers, isolated temp DATA_DIR per run, app on 127.0.0.1:4191, `SEED_PATIENTS=20`, `PBKDF2_ITERATIONS=1000` (NODE_ENV=test) |
| Executed by | Tester/QA Automation agent |
| Reviewed by | not yet reviewed |

### 1. Summary (UI automation only)
| Metric | Value |
|--------|-------|
| Automated UI tests | 211 (17 spec files) |
| Passed / failed / skipped | 199 / 0 / 12 (11 `test.fixme` for open defects BUG-004, BUG-005, BUG-006; 1 environmental skip TC-APT-016) |
| Runs | Final runs A and B identical: 5.5 min and 5.1 min (earlier development runs are not counted) |
| Flaky tests | 0 in the two final runs (3 intermittent failures found in earlier runs were fixed, see E2E-1.md) |
| Open defects found | 3 (0 critical, 0 high, 1 medium, 2 low) |
| Accessibility | axe WCAG 2.1 AA, serious/critical: 0 on login, dashboard, patient list, patient form and record, appointment calendar, queue, visit workspace (4 tabs), invoice editor + payment dialog, inventory, audit, reports, settings, users, my account |
| Not covered | see `planning/module-reports/E2E-1.md` |

### 2. Results by module (tests, not catalogue cases)
| Module | Passed | Failed | Skipped | Notes |
|--------|--------|--------|---------|-------|
| AUT (auth, rbac, account, users) | 54 | 0 | 10 | skipped: BUG-004 (1), BUG-005 (9) |
| PAT | 20 | 0 | 0 | |
| APT | 12 | 0 | 1 | TC-APT-016 needs a free slot today (Sunday run) |
| VIS | 21 | 0 | 1 | BUG-006 |
| RX (prescriptions, labs) | 10 | 0 | 0 | |
| BIL | 14 | 0 | 0 | |
| INV | 12 | 0 | 0 | |
| RPT | 10 | 0 | 0 | |
| AUD | 7 | 0 | 0 | |
| SET (settings, backup, modules) | 9 | 0 | 0 | |
| ACC (axe) | 15 | 0 | 0 | |
| Shell smoke (+ login data-driven) | 15 | 0 | 0 | |
| SEC / ISO / DEP / PRF | - | - | - | not executed in this report |

### 3. Failed and blocked cases
No failed test in the final runs. Defect-linked (`test.fixme`):
| TC | Defect | Severity | Status | Notes |
|----|--------|----------|--------|-------|
| TC-AUT-008 (partly), TC-AUT-014 | BUG-005 | Medium | New | non-admin roles can open the /users and /appointments/schedules screens |
| TC-AUT-001 (route /login) | BUG-004 | Low | New | "Page not found" after sign-in from /login |
| TC-VIS-011 (message) | BUG-006 | Low | New | sign-note error not actionable |

### 4. Defects summary
BUG-004 (Low), BUG-005 (Medium), BUG-006 (Low): all New; see `bugs/bug-log.md`. No critical/high open; BUG-005 should be fixed before sign-off of US-AUT-002.

### 5. Security, accessibility and performance results
Accessibility: see summary. Security: only RBAC/401/403 UI+API checks from this suite; no security-scan results here. Performance: not measured here (see testing/performance).


---

## TER-002: current results (added 2026-12-04, from FIX-1 and FIX-2)
TER-001 above is the first full run (2026-11-15) and is kept for history. Later runs changed the picture:

| Suite | Result | Source |
|---|---|---|
| Vitest unit and API tests | 98 files, 1,209 tests, all passed | `planning/module-reports/FIX-2.md` |
| Playwright end-to-end | 211 tests: 210 passed, 0 failed, 1 skipped (TC-APT-016, conditional on a free slot later the same day) | `FIX-1.md`, `FIX-2.md` |
| BUG-004, BUG-005, BUG-006 | fixed; their 11 `test.fixme` tests now pass | `bugs/bug-log.md` |
| Lint | 0 errors, 83 warnings | `FIX-2.md` |
| Performance | not all budgets met at 25 users (patient search, login, busy mixed workload); not re-measured after the fixes | `PERF-1.md`, `FIX-1.md` |

The "Last result" cells in `testing/test-cases/*.md` and the statuses in `testing/traceability-matrix.md` were not regenerated and are partly stale; the deliverables (`deliverables/03-traceability/` and `deliverables/07-test-execution/`) carry the corrected picture.
