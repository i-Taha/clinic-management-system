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


---

## TER-003: current results (2026-12-04, final build)
TER-001 (2026-11-15) and TER-002 above are kept for history. This section is the current state. Every number below comes from a result file or a script that reads one (source in the last column); nothing was estimated.

| Field | Value |
|-------|-------|
| Report ID | TER-003 |
| Date | 2026-12-04 |
| Build | `dist/` of the working tree after FIX-1, FIX-2, FIX-3 and the showcase role (CHG-014); package version 0.1.0; no git commit reference was used for the run |
| Environment | Windows 11, Node 24, Playwright Chromium, isolated temp DATA_DIR per run; the PC has about 1 GB free RAM during reporting |
| Executed by | Developer / Tester agents (unit and E2E), Performance Tester agent (PERF-2); report compiled by the QA reporting engineer |
| Reviewed by | not yet reviewed by a human |

### 1. Suites
| Suite | Result | Source |
|-------|--------|--------|
| Vitest unit and API | 103 files, 1,253 tests, 1,253 passed, 0 failed, 0 skipped (re-run for this report, about 86 s of test time) | `planning/demo-showcase/vitest-results.json` |
| Playwright end to end (Chromium) | 246 tests, 245 passed, 0 failed, 1 skipped (TC-APT-016, conditional on a free slot later the same day); 4.7 min (sum of spec times 284.6 s) | `testing/automation/test-results/junit.xml` (header tests=246, failures=0, skipped=1), `planning/demo-showcase/verify-e2e3.txt` |
| Performance at 25 users (PERF-2) | all budgets met except login p95 318 ms vs 300 ms (PBKDF2 600,000 iterations by design, KI-01); mixed day p95 88 ms, 0.69 % errors | `planning/module-reports/PERF-2.md` |

### 2. Test cases (303) by last result, written by `deliverables/03-traceability/tools/update-results.mjs`
| Last result | Cases |
|-------------|-------|
| Passed (a real passing test carries the case id; 127 cases have several tests, all must pass) | 286 |
| Passed in part (TC-APT-016 (unit 7/7, E2E skipped), TC-BIL-027 (spec conflict, DEC-10 pending), TC-BIL-028, TC-SET-019, TC-TS-012, TC-TS-020, TC-TS-023, TC-TS-024 (static or partial evidence, see each case)) | 8 |
| Covered by PERF-2 (TC-PRF-001, TC-PRF-002, TC-PRF-003, TC-RPT-012) | 4 |
| Manual / not automatable (TC-TS-006, TC-ISO-003, TC-PAT-026; reasons in `testing/automation/tools/non-automated.json`) | 3 |
| Not run (TC-PRF-004 NBomber, TC-PRF-005 30-minute soak) | 2 |
| Failed | 0 |

**What Passed means.** Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part.

Stories: 65; 56 Passed, 9 In progress, 0 Failed (`testing/traceability-matrix.md`, columns written by the same script). Requirements 65, acceptance criteria 210; the RTM consistency check is clean (`node deliverables/03-traceability/tools/build-rtm.mjs --check` exits 0).

### 3. Defects
BUG-001..008: BUG-001..003 Closed; BUG-004, BUG-005, BUG-006 Verified (2026-12-04); BUG-007 and BUG-008 Fixed (2026-12-04, FIX-3; `planning/module-reports/FIX-3.md`). No Critical or High finding in any source. Independent review 1 status: `planning/reviews/independent-review-1.md` and FIX-2.

### 4. Not measured
Load above 25 users; 30-minute soak; the 50,000-patient volume (PERF-2 used 10,030 patients, about 20 %); NBomber re-run; spike and stress after the fixes; browsers other than Chromium; any human audit or legal review. The one login budget miss (318 ms vs 300 ms) is a single run on a shared machine; no repeat or confidence interval exists.

### 5. Evidence
`testing/automation/test-results/junit.xml`, `planning/demo-showcase/vitest-results.json`, `planning/demo-showcase/verify-e2e3.txt`, `planning/module-reports/E2E-2.md`, `FIX-3.md`, `PERF-2.md`, `testing/automation-coverage-map.md`, `deliverables/03-traceability/last-results-summary.json`.
