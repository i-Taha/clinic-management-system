# Test Execution Report (consolidated)

Generated from files on 2026-12-04. Clinic root = `CLINIC` (`C:\dev_projects\Applied Software Testing\clinic-management-system`). Nothing was executed to write this report. Where a figure is not in any source it says "not measured".

## 1. Summary

| Suite | Tool | Tests | Passed | Failed | Skipped | Date of last run | Duration | Source |
|-------|------|-------|--------|--------|---------|------------------|----------|--------|
| Unit and API | Vitest (`npm test`) | 1209 in 98 files | 1209 | 0 | 0 | 2026-11-15 | not measured | `CLINIC\planning\module-reports\FIX-2.md` |
| E2E UI | Playwright TypeScript, Page Object Model, Chromium (`npm run test:ui`) | 211 | 210 | 0 | 1 | 2026-11-15 | 5.9 min | `FIX-2.md` (also `FIX-1.md`: 5.5 min) |
| Performance | JMeter 5.6.3 and NBomber 6.7.1 | 8 budget rows | 2 pass, 4 partly, 1 fail, 1 not run | - | - | 2026-11-14/15 | see section 4 | `PERF-1.md`, `CLINIC\testing\performance\reports\summary.md` |

Combined automated count in the last recorded runs: 1209 + 211 = 1420 tests: 1419 passed (1209 + 210), 1 skipped, 0 failed (arithmetic over the table above).

## 2. Unit and API tests (Vitest)

| Pass | Files | Tests | Passed | Source |
|------|-------|-------|--------|--------|
| Integration pass 1 (INTEGRATION-1) | 94 | 1184 | 1184 | `INTEGRATION-1.md` "Verification" |
| Fix pass 1 (FIX-1) | 97 | 1198 | 1198 | `FIX-1.md` "Real command results" (was 94 / 1184; +3 files, +14 tests) |
| Fix pass 2 (FIX-2), last recorded | 98 | 1209 | 1209 | `FIX-2.md` "Commands and real results" |

Other gates recorded in the same runs (`FIX-2.md`): `npx tsc --noEmit -p .` clean; `npm run lint` 0 errors, 83 warnings; `npm run deps:check` no violations (522 modules, 1074 dependencies); `npm run build` succeeded.

New tests added by the fix passes (from the reports): FIX-1: `route-access.test.ts` (3), `form-errors.test.ts` (2), `overload-guard.test.ts` (5), plus booking/reports/patient-search/config cases; FIX-2: module-loader, restore, backup, auth-hardening, auth-login, notes, prescription-lifecycle and reports tests.

Per-module Vitest test counts are not in any recorded result ("not measured" per module). A script count of the 98 test files by folder under `CLINIC\src` (files only, derived 2026-12-04): appointments 9, audit 5, auth 8, billing 11, inventory 9, patients 9, prescriptions 11, reports 4, settings 7, visits 10, app 6, shared 9 (config 1, crypto 3, db 2, events 1, http 1, logger 1). Total 98, equal to the recorded file count.

## 3. Playwright TypeScript E2E (211 tests)

Framework (E2E-1): 23 page objects, 17 spec files, two Playwright projects (`chromium`, and `disruptive` for the module-disable spec), 2 workers, isolated temp `DATA_DIR` per run (migrate and seed by `globalSetup`), app on `127.0.0.1:4191`, `SEED_PATIENTS=20`, `PBKDF2_ITERATIONS=1000` (`NODE_ENV=test`). Zero `waitForTimeout` in the suite (`E2E-1.md` "Flakiness").

Run history:

| Run | Tests | Passed | Failed | Skipped | Duration | Source |
|-----|-------|--------|--------|---------|----------|--------|
| E2E-1 final run A (2026-11-14/15) | 211 | 199 | 0 | 12 (11 `test.fixme` for BUG-004/005/006 + 1 conditional) | 5.5 min | `E2E-1.md` |
| E2E-1 final run B | 211 | 199 | 0 | 12 | 5.1 min | `E2E-1.md` |
| FIX-1 (after fixing the 3 bugs; `fixme` removed) | 211 | 210 | 0 | 1 | 5.5 min | `FIX-1.md` |
| FIX-2 (after review remediation) | 211 | 210 | 0 | 1 | 5.9 min | `FIX-2.md` |

Accessibility: axe WCAG 2.1 AA, serious or critical violations 0 on the pages listed in `CLINIC\testing\test-execution-report.md` TER-001 section 1 (15 tests). Flaky tests in the final runs: 0 (three intermittent failures found earlier were fixed at the root cause, `E2E-1.md`).

### Per-module results (tests, not catalogue cases)

Basis: TER-001 per-module table (`CLINIC\testing\test-execution-report.md`, run of 199 passed / 12 skipped) plus the 11 tests that `FIX-1.md` re-enabled (BUG-004 x1 in AUT, BUG-005 x9 in AUT, BUG-006 x1 in VIS). The "now" columns are derived by adding those 11 to the TER-001 passed counts; the sum is 210, equal to the recorded total.

| Module | Passed (TER-001) | Skipped (TER-001) | Passed now (derived) | Skipped now | Notes |
|--------|------------------|-------------------|----------------------|-------------|-------|
| AUT (auth, rbac, account, users) | 54 | 10 | 64 | 0 | |
| PAT | 20 | 0 | 20 | 0 | |
| APT | 12 | 1 | 12 | 1 | TC-APT-016 conditional skip |
| VIS | 21 | 1 | 22 | 0 | |
| RX (prescriptions, labs) | 10 | 0 | 10 | 0 | |
| BIL | 14 | 0 | 14 | 0 | |
| INV | 12 | 0 | 12 | 0 | |
| RPT | 10 | 0 | 10 | 0 | |
| AUD | 7 | 0 | 7 | 0 | |
| SET (settings, backup, modules) | 9 | 0 | 9 | 0 | |
| ACC (axe) | 15 | 0 | 15 | 0 | |
| Shell smoke and data-driven login | 15 | 0 | 15 | 0 | |
| **Total** | **199** | **12** | **210** | **1** | |
| SEC / ISO / DEP / PRF | - | - | - | - | not executed in this suite (TER-001) |

### Test-case catalogue status (derived by script from `CLINIC\testing\test-cases\*.md`, "Last result" column)

249 test cases in the catalogue (214 linked to the 65 stories, including 18 for the 7 technical stories TS-001..007; 35 cross-cutting: SEC 14, ACC 7, ISO 5, DEP 4, PRF 5). Recorded last result: Passed 114, Passed in part 1 (TC-AUT-008), Skipped 1 (TC-APT-016), Defect 1 (TC-AUT-014), Not run 132. These last-result cells were written before FIX-1 and are partly stale (section 9). 

## 4. Performance (JMeter and NBomber, PERF-1)

Environment (`PERF-1.md` "Setup actually used"): Intel Core i5-1035G1 (4 cores / 8 threads), 7.8 GB RAM, Windows 11 Home, Node v24.14, JDK 17.0.21, JMeter 5.6.3, .NET SDK 10.0.101; app, load tool and sampler on the same machine; own instance on port 4190, `NODE_ENV=production` (PBKDF2 600,000), temp `DATA_DIR`; `RATE_LIMIT_ENABLED=false` on the test instance only. Data: 10,030 patients, 20,015 appointments, 8,006 visits, 6,002 invoices (about 20 % of the 50,000-patient target; large volume NOT tested). Runs on 2026-11-14 and 2026-11-15; folders stamped `*-20261114-233930`, `-000410`, `-000617`, `-001842`, `-002941` were disturbed by concurrent E2E activity and are evidence only (`summary.md`); the quiet-machine second pass is used.

Budgets (`PERF-1.md` "Results against budgets"; verdicts as recorded, status icon words are mine):

| # | Budget | Measured | Status |
|---|--------|----------|--------|
| 1 | Cold start < 5 s | 5 starts 0.64, 1.81, 2.36, 1.09, 9.94 s; 32 further starts 0.55 to 4.69 s | Partly (one 9.94 s outlier; repeat on a quiet machine needed) |
| 2 | Idle memory < 250 MB | 87 to 89 MB | Pass |
| 3 | Memory under load < 500 MB (25 users) | peaks 366 to 483 MB (PF-07 483 MB, close); 200 users 562 MB | Pass at 25 users, fail at 200 users |
| 4 | Error rate < 1 % | 0 % in PF-01..05 and mixed 25 users; PF-07 10.6 %; spike 100 users 7.4 % (JMeter) / 2.3 % (NBomber); stress 200 users 9.9 % | Partly (fails PF-07 and beyond about 85 users) |
| 5 | p95 < 300 ms typical | PF-03 booking 36/47 ms; PF-04 invoice 24/30/37 ms; PF-01 auth/me 5 ms; login 464 ms | Partly (login misses by design, PBKDF2) |
| 6 | p95 < 500 ms search, dashboard, report at 25 users | reports 305 to 421 ms pass; patient search 891 ms (surname), 733 (MRN), 701 (detail) FAIL; front-desk appointment list (PF-07) about 8 s FAIL | Partly (fail on search and PF-07) |
| 7 | Mixed realistic day, 25 users (PF-06) | JMeter p95 1,295 ms (p50 340, 0 % errors); control run p95 1,109 ms; NBomber ramp p95 2.6 s | Fail |
| 8 | Soak 30 min | not run; 10-minute soaks only (NBomber 0.03 % errors, memory plateau 340 to 390 MB) | Not run (inconclusive) |

Breaking point (JMeter stress 0 to 200 users, 10 min): throughput ceiling about 20 to 25 req/s; p95 above 2 s from about 33 to 43 users; errors above 1 % from about 85 users, above 5 % from about 106; at 200 users p95 about 26 to 28 s, 24 to 38 % errors, memory 562 MB.

After PERF-1, FIX-1 changed PERF-01, 02, 05, 06 and measured single-user only (e.g. `GET /appointments` wide range 592 ms to 66 ms; patient search 55 to 41 ms; overload guard 28 of 30 parallel logins answered 503 with `Retry-After`). The load budgets were NOT re-measured under JMeter after the fixes (`FIX-1.md` "Remaining issues"). NBomber licence: free for personal and academic use only (`PERF-1.md`).

Report folders (not copied, large raw JMeter and HTML dashboards), all under `CLINIC\testing\performance\reports\`: `summary.md` (index), `jmeter-smoke-20261114-232911`, `coldstart-20261114-233619`, `jmeter-load25-pf0{1,2,3,4,5,7}-20261115-012804`, `jmeter-mixed25-pf06-20261115-012804`, `jmeter-soak25-5min-20261115-011959`, `jmeter-spike100-20261115-015053`, `jmeter-stress200-20261115-015227`, `nbomber-20261115-021017\{ramp,constant25,spike,soak}`. Each holds `results.jtl`, `summary.md/json`, `process-samples.csv` and `html\index.html`.

## 5. Environments and dates

| Item | Clinic E2E / Vitest | Performance |
|------|--------------------|-------------|-------------|
| Dates | 2026-11-14 to 2026-11-15 | 2026-11-14 to 2026-11-15 |
| OS / machine | Windows 11; same laptop class | Windows 11 Home, i5-1035G1, 7.8 GB |
| Runtime | Node 24 | Node v24.14, JDK 17.0.21, .NET 10.0.101 |
| Browser | Chromium (Playwright 1.65) | none (HTTP load) |
| App instance | built `dist/`, port 4191, temp DATA_DIR, `NODE_ENV=test` | port 4190, production mode, 10k-patient DB |
| Build / commit | working tree, package version 0.1.0 (no commit id recorded in TER-001) | same |

## 6. Skipped tests and why

| Test | Count | Why | Source |
|------|-------|-----|--------|
| `TC-APT-016` (check-in of a scheduled appointment) | 1 (the only skip in the last full run) | conditional: needs a still-free slot later today; skipped on weekends and after clinic hours; the runs happened on a Sunday (2026-11-15). The walk-in flow TC-APT-017 covers the queue meanwhile | `E2E-1.md`, `FIX-1.md` |
| 11 `test.fixme` for BUG-004 (1), BUG-005 (9), BUG-006 (1) | 11 in the E2E-1 runs, 0 after FIX-1 | linked to then-open defects; fixes made, `test.fixme` removed, tests pass | `E2E-1.md`, `FIX-1.md` |

Not covered at all by automation (E2E-1 "What could NOT be covered"): break-glass UI, consents, schedule editing and time-off, deactivated-patient booking, lockout expiry and server idle expiry, backup restore and tampered backup, tax rate and discount settings, security payload suites, keyboard-only registration, 200 % zoom, print dialogs, browsers other than Chromium. Performance gaps: 30-minute soak, 50,000-patient volume, NBomber stress on a verified quiet machine (`PERF-1.md`).

## 7. Inconsistencies between sources

1. `CLINIC\testing\test-execution-report.md` (TER-001) still reports 199 passed / 12 skipped and BUG-004/005/006 as "New"; `FIX-1.md` and `bug-log.md` record all three as Fixed and the suite at 210 passed / 1 skipped.
2. `CLINIC\testing\traceability-matrix.md` still shows four stories as "Failed" (US-AUT-001, -002, -003, US-VIS-004) citing BUG-004/005/006, which are fixed. Test-case files still carry "Defect BUG-005" (TC-AUT-014) and "Passed in part" (TC-AUT-008).
3. Bug status: BUG-004/005/006 are "Fixed" with "verification by Tester pending" even though the re-enabled E2E tests pass; the lifecycle value Verified is not yet set.
4. KI-18 says 10 lint warnings; `FIX-1.md`/`FIX-2.md` and the review record 83 (71 in `src`).
5. The bulk performance data is described as 6,002 invoices in `PERF-1.md` but 502 invoices in the `FIX-1.md` benchmark DB (different prepared databases; both statements are true for their own database).
