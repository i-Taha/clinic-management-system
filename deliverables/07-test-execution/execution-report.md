# Test Execution Report (consolidated, current as of 2026-12-04)

Clinic root = `CLINIC` (`C:\dev_projects\Applied Software Testing\clinic-management-system`). Figures come from result files (named next to each figure) or from scripts that read them. Where a figure is not in any source it says "not measured". The older consolidated figures (211 E2E tests, 1,209 Vitest tests) are kept only in the history tables.

## 1. Summary

| Suite | Tool | Tests | Passed | Failed | Skipped | Date of last run | Duration | Source |
|-------|------|-------|--------|--------|---------|------------------|----------|--------|
| Unit and API | Vitest (`npm test`) | 1,253 in 103 files | 1,253 | 0 | 0 | 2026-12-04 | about 86 s of test time (first start to last finish in the JSON) | `planning/demo-showcase/vitest-results.json` (re-run by the QA reporting engineer; also the fix agent's final run, `FIX-3.md`) |
| E2E UI | Playwright TypeScript, Page Object Model, Chromium (`npm run test:ui`) | 246 | 245 | 0 | 1 | 2026-12-04 | 4.7 min (4.74 min = sum of spec times 284.6 s) | `testing/automation/test-results/junit.xml` (header tests=246 failures=0 skipped=1), `planning/demo-showcase/verify-e2e3.txt` |
| Performance (25 users) | JMeter 5.6.3 (PERF-2; NBomber not re-run) | budgets: all met except login p95 | see section 4 | - | - | 2026-12-04 | cold start, 180 s per profile, 360 s mixed day | `planning/module-reports/PERF-2.md` |

Combined automated count: 1,253 + 246 = 1,499 tests: 1,498 passed, 1 skipped, 0 failed (arithmetic over the table above).

Test cases (303 in `testing/test-cases/`, last result written by `deliverables/03-traceability/tools/update-results.mjs`): 286 Passed, 8 Passed in part, 4 Covered by PERF-2, 3 Manual / not automatable, 2 Not run, 0 Failed. 127 cases have several tests; all of them must pass for a case to be Passed. **What Passed means:** Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part.

## 2. Unit and API tests (Vitest)

| Pass | Files | Tests | Passed | Source |
|------|-------|-------|--------|--------|
| Integration pass 1 (INTEGRATION-1) | 94 | 1,184 | 1,184 | `INTEGRATION-1.md` |
| Fix pass 1 (FIX-1) | 97 | 1,198 | 1,198 | `FIX-1.md` |
| Fix pass 2 (FIX-2) | 98 | 1,209 | 1,209 | `FIX-2.md` |
| E2E-2 (BUG-008 expected fail present) | 99 | 1,225 passed + 1 expected fail | - | `E2E-2.md` |
| FIX-3 | 103 | 1,248 | 1,248 | `FIX-3.md` |
| Re-run for this report (2026-12-04) | 103 | 1,253 | 1,253 | `vitest-results.json` |

Per area (files / tests, script-derived from the JSON): audit 5 / 55, auth 9 / 104, patients 10 / 118, appointments 9 / 108, visits 10 / 113, prescriptions 11 / 138, billing 11 / 174, inventory 9 / 113, reports 5 / 85, settings 7 / 128, app (shell, loader, tooling checks) 7 / 68, shared (config 2 / 10, crypto 3 / 17, db 2 / 10, events 1 / 4, logger 1 / 3, http 1 / 5) 10 / 49. Total 103 files, 1,253 tests.

Other gates (from `FIX-3.md`, not re-run for this report): `npx tsc --noEmit -p .` clean; `npm run lint` 0 errors, 98 warnings; `npm run deps:check` no violations (522 modules); `npm run build` succeeded.

## 3. Playwright TypeScript E2E (246 tests)

Framework: 20 page objects (BasePage plus 19 pages), 4 components, 21 spec files (178 `test()` declarations, expanded to 246 tests by loops), two Playwright projects (`chromium`, and `disruptive` for the module-disable specs), isolated temp `DATA_DIR` per run, app on `127.0.0.1:4191`. Run history:

| Run | Tests | Passed | Failed | Skipped | Duration | Source |
|-----|-------|--------|--------|---------|----------|--------|
| E2E-1 final run A (2026-11-15) | 211 | 199 | 0 | 12 (11 `test.fixme` for BUG-004/005/006 + 1 conditional) | 5.5 min | `E2E-1.md` |
| FIX-1 | 211 | 210 | 0 | 1 | 5.5 min | `FIX-1.md` |
| FIX-2 | 211 | 210 | 0 | 1 | 5.9 min | `FIX-2.md` |
| E2E-2 final run (1 worker) | 246 | 244 | 0 | 2 (BUG-007 `test.fixme`, TC-APT-016) | 7.4 min | `E2E-2.md` |
| Full run on the final build (2026-12-04) | 246 | 245 | 0 | 1 (TC-APT-016) | 4.7 min | `junit.xml`, `verify-e2e3.txt` |

### Per-module results (tests, from `junit.xml` by spec file)

| Module | Spec files | Tests | Passed | Skipped |
|--------|------------|-------|--------|---------|
| AUT | auth, account, users, rbac | 64 | 64 | 0 |
| PAT | patients | 20 | 20 | 0 |
| APT | appointments | 13 | 12 | 1 (TC-APT-016) |
| VIS | visits | 22 | 22 | 0 |
| RX | prescriptions | 10 | 10 | 0 |
| BIL | billing | 14 | 14 | 0 |
| INV | inventory | 12 | 12 | 0 |
| RPT | reports | 10 | 10 | 0 |
| AUD | audit | 7 | 7 | 0 |
| SET | settings, settings-modules (incl. TC-SET-004 and TC-ISO-001 in `disruptive`) | 10 | 10 | 0 |
| ACC | accessibility (axe), ux-accessibility | 27 | 27 | 0 |
| SEC | security | 10 | 10 | 0 |
| Module gaps | module-gaps | 8 | 8 | 0 |
| Shell smoke, data-driven | app-shell, login-data-driven, data-provider | 19 | 19 | 0 |
| **Total** | 21 files | **246** | **245** | **1** |

### Test-case status (303 cases, from `testing/test-cases/*.md` after `update-results.mjs`)

| Last result | Cases |
|-------------|-------|
| Passed (E2E 2026-12-04 or unit 2026-12-04) | 286 |
| Passed in part (TC-APT-016 (unit 7/7, E2E skipped), TC-BIL-027 (spec conflict, DEC-10 pending), TC-BIL-028, TC-SET-019, TC-TS-012, TC-TS-020, TC-TS-023, TC-TS-024 (static or partial evidence, see each case)) | 8 |
| Covered by PERF-2 (TC-PRF-001, 002, 003, TC-RPT-012) | 4 |
| Manual / not automatable (TC-TS-006, TC-ISO-003, TC-PAT-026) | 3 |
| Not run (TC-PRF-004 NBomber, TC-PRF-005 30-minute soak) | 2 |
| Failed | 0 |

Stories: 65 (56 Passed, 9 In progress, 0 Failed). Requirements 65, acceptance criteria 210. Automation map: `testing/automation-coverage-map.md` (161 Playwright by id, 133 Vitest, 9 documented as not automatable, 0 without either).

## 4. Performance (PERF-1 and PERF-2)

Environment (`PERF-2.md`): same machine as PERF-1 (i5-1035G1, 7.8 GB RAM, Windows 11), `dist/` built after FIX-1, own instance on port 4190, temp DATA_DIR, `RATE_LIMIT_ENABLED=false`, `NODE_ENV=production` (real PBKDF2). Data: 10,030 patients, 20,015 appointments, 8,006 visits, 6,002 invoices, about 20 % of the 50,000-patient target. Run one at a time; 5 cold starts, 180 s per profile at 25 users (ramp-up 30 s, think time 1 s), 360 s mixed day. Free RAM about 1.4 to 1.8 GB during the runs; machine background noise not controlled; one run per profile.

### Before and after (25 users, p95 ms; PERF-1 folders `*-20261115-012804`, PERF-2 `*-20261204-*`)
| Metric | PERF-1 | PERF-2 | Budget | Verdict |
|--------|--------|--------|--------|---------|
| Cold start (5 starts) | 0.64 / 1.81 / 2.36 / 1.09 / 9.94 s | 1.23 / 1.07 / 1.06 / 0.57 / 1.06 s (further starts inside runs 0.56 to 1.15 s) | < 5 s | Met (the 9.94 s outlier did not repeat) |
| Idle memory (30 s) | 87 to 89 MB | 80.4 to 81.3 MB | < 250 MB | Met |
| PF-02 surname search | 891 | 52 | < 500 | Met |
| PF-02 MRN search | 733 | 26 | < 500 | Met |
| PF-02 patient detail | 701 | 25 | < 500 | Met |
| PF-07 appointments list (range, status filter) | 8,972 (11.2 % err) | 113 | < 500 | Met |
| PF-07 queue / doctors | 7,149 / 7,878 | 66 / 65 | < 300 | Met |
| PF-07 error rate | 10.61 % | 0.70 % (24 x 503 SERVER_BUSY) | < 1 % | Met |
| PF-03 slots / booking | 36 / 47 | 11 / 11 | < 300 | Met |
| PF-04 invoice create / issue / pay | 24 / 30 / 37 | 9 / 8 / 10 | < 300 | Met |
| PF-01 login | 464 (p50 317) | 318 (p50 199) | < 300 | Missed by 18 ms; PBKDF2 600,000 iterations by design (KI-01). Code unchanged, so the improvement is machine state (the baseline machine was slower), not a fix |
| PF-01 auth/me, logout | 5 / 8 | 3 / 4 | < 300 | Met |
| PF-05 dashboard | 360 | 335 | < 500 | Met |
| PF-05 revenue day / service / doctor | 347 / 403 / 421 | 372 / 407 / 491 | < 500 | Met (doctor barely, 9 ms of margin) |
| PF-05 appointments / patients reports | 308 / 329 | 344 / 370 | < 500 | Met |
| PF-05 outstanding / stock | 305 / 355 | 384 / 392 | < 500 | Met (slightly slower: 6,000 invoices vs 502 in FIX-1 check; paging helps size, not the summary cost) |
| Mixed day 25 users overall | p95 1,295, p50 340, 0 % err | p95 88, p50 8, 0.69 % err | 300 / 500, < 1 % | Met |
| Mixed: search surname / detail | 1,249 / 1,219 | 88 / 72 | < 500 | Met |
| Mixed: front-desk list / queue | 1,980 / 1,059 | 103 / 58 | < 300 | Met |
| Mixed: revenue by doctor, outstanding | 1,914 / 1,214 | 247 / 150 | < 500 | Met |
| Memory peak, working set | PF-05 388, PF-07 483, mixed 366 | PF-05 420, PF-07 267, mixed 342, PF-02 168, PF-03 134 | < 500 MB | Met (PF-05 is the highest at 84 % of the budget) |
| Throughput (mixed) | 14.9 req/s | 20.5 req/s | n/a | Higher because replies are faster (closed loop, same think time) |

Verdict (PERF-2): all budgets met at 25 users except login p95 318 ms against 300 ms (PBKDF2 600,000 iterations by design, KI-01; the code did not change, so the improvement from 464 ms is machine state, not a fix). Report endpoints are 335 to 491 ms: inside the 500 ms report budget, not the 300 ms typical one; revenue by doctor has only 9 ms of margin. Two events need a repeat on a quieter machine: 47 and 24 responses of 503 SERVER_BUSY (the overload guard shedding during an event-loop stall of unknown cause; mixed day 0.69 %, PF-07 0.70 %).

Not measured: any load above 25 users after the fixes (stress, spike, PERF-05 shedding at 100 to 200 users), the 30-minute soak, the 50,000-patient volume, NBomber after the fixes. PERF-1 breaking point (before the fixes): throughput ceiling about 20 to 25 req/s, errors above 1 % from about 85 users. NBomber licence: free for personal and academic use only (`PERF-1.md`).

Raw reports (not copied): `testing\performance\reports\` (`coldstart-20261204-190321`, `jmeter-load25-pf0{1,2,4,5,7}-20261204-190614`, `jmeter-load25-pf03-20261204-193322`, `jmeter-mixed25-pf06-20261204-193322`; the `-190614` PF-03 and mixed runs are evidence only because of a test-data defect).

## 5. Environments and dates

| Item | Unit / E2E | Performance |
|------|-----------|-------------|
| Dates | 2026-12-04 (history 2026-11-14 to 2026-12-04) | 2026-12-04 (PERF-2), 2026-11-14/15 (PERF-1) |
| OS / machine | Windows 11; about 1 GB free RAM while reporting | Windows 11 Home, i5-1035G1, 7.8 GB |
| Runtime | Node 24 | Node v24.14, JDK 17.0.21, JMeter 5.6.3 |
| Browser | Chromium (Playwright) | none (HTTP load) |
| App instance | built `dist/`, port 4191, temp DATA_DIR, `NODE_ENV=test` | port 4190, production mode, 10k-patient DB |
| Build / commit | working tree, package version 0.1.0 (no commit id recorded) | same |

## 6. Skipped tests and why

| Test | Count | Why | Source |
|------|-------|-----|--------|
| `TC-APT-016` (check-in of a scheduled appointment) | 1 (the only skip in the final run) | conditional: needs a still-free slot later the same day | `E2E-1.md`, `FIX-1.md`, `junit.xml` |
| `test.fixme` for BUG-004 (1), BUG-005 (9), BUG-006 (1), BUG-007 (1) | 0 now | all four defects fixed; `fixme` removed and the tests pass | `FIX-1.md`, `FIX-3.md` |

Not automatable here (documented reasons in `testing/automation/tools/non-automated.json`): TC-PRF-004, TC-PRF-005 not run; TC-TS-006 (real launcher and visible browser), TC-ISO-003 (no fault hook in the product), TC-PAT-026 (no reveal action in the product). Not covered: browsers other than Chromium, the real gitleaks scan (not installed; TC-TS-012 and TC-TS-020 prove the wiring only), a live run of `backup-clinic.bat` with a real admin password.

## 7. Inconsistencies between sources

1. Resolved by this refresh: TER-001, the case files and the traceability matrix used to show 199 passed / 12 skipped and BUG-004..006 as open; they now carry the 2026-12-04 results (TER-003 added; TER-001 and TER-002 kept as history).
2. Resolved (FIX-4): `bugs/bug-log.md` now cites the final run (245 passed, 1 skipped) and names the earlier 244 / 2 skipped run as earlier.
3. Lint warnings: `FIX-2.md` 83, `FIX-3.md` 98, `E2E-2.md` 96, showcase worktree 85; KI-18 now says 98 (`npm run lint`, FIX-4, 0 errors). The count changes with each change set.
4. The bulk performance data is 6,002 invoices in PERF-1 and PERF-2 but 502 invoices in the FIX-1 benchmark DB (different prepared databases).
5. Static versus run-time test counts: 178 `test()` declarations in the specs, 246 tests at run time (loops); the RTM counts titles, not runs.
6. The RTM static scan finds 14 cases with no Playwright or `it()` title reference; 5 of them (TC-APT-004, TC-APT-020, TC-AUT-031, TC-SET-002, TC-SET-013) are passed by Vitest tests whose ids sit in `describe` or generated titles that the vitest JSON does see.
