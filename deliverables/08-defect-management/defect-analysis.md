# Defect analysis

Generated from files on 2026-12-04. Counts were derived by script from `bugs/bug-log.md`, `planning/reviews/independent-review-1.md` (F-01..F-19) with its remediation table, `bugs/known-issues-and-risks.md` (KI, PERF) and `FIX-2.md`. Root-cause and module groupings are my classification (judgement), marked as such. Row-level detail: `defect-reports.md`.

## 1. Population and definitions

| Group | Count | What it is |
|-------|-------|------------|
| Bug-log bugs (BUG-001..006) | 6 | confirmed defects found by Developer (3) and Tester (3) |
| Independent review findings F-01..F-19 | 19 | static and dynamic security and quality review of the product |
| Load-test findings PERF-01..PERF-07 | 7 | 3 "defects", 3 "risks", 1 test gap (rated by priority, not severity) |
| Found during remediation (FIX-2) | 2 | 1 Medium, 1 Low, listed in `FIX-2.md` only |
| **Product-side findings** | **34** | the four groups above |
| Known issues KI-01..KI-22 | 22 | limitations and anticipated risks, "not defects yet"; analysed separately (section 8) |


## 2. By severity

| Severity | Bug log | Review F | FIX-2 | PERF (priority) | Product total |
|----------|---------|----------|-------|-----------------|---------------|
| Critical | 0 | 0 | 0 | - | 0 |
| High | 0 | 0 | 0 | - | 0 |
| Medium | 2 | 6 | 1 | - | 9 |
| Low | 4 | 10 | 1 | - | 15 |
| Info | 0 | 3 | 0 | - | 3 |
| Unrated (PERF: P2 x3, P3 x3, test gap x1) | 0 | 0 | 0 | 7 | 7 |
| **Total** | **6** | **19** | **2** | **7** | **34** |

No Critical or High finding in any source. Release rule in `bug-log.md` (Critical/High open block release) is therefore not triggered, but the review's own conditions for real PHI are separate (F-02 open).

## 3. By status

| Group | Closed or Fixed | Partly fixed | Open | Accepted / no action | Notes |
|-------|-----------------|--------------|------|----------------------|-------|
| Bug log (6) | Closed 3; Fixed 3 (verification by Tester pending) | 0 | 0 | 0 | BUG-004..006 fixes demonstrated by re-enabled E2E tests |
| Review F (19) | Fixed 7 (F-01, 03, 04, 05, 06, 07, 16) | 0 | 12 (F-02, 08, 09, 10, 11, 12, 13, 14, 15, 17, 18, 19) | 0 | fixes verified by unit and API tests, not against a live `dist` server; F-04 and F-16 have documented residual gaps |
| PERF (7) | Fixed 2 (PERF-01, 05) | 2 (PERF-02, 06) | 2 (PERF-03, 07) | Accepted 1 (PERF-04) | load budgets not re-measured after fixes |
| FIX-2 extras (2) | 1 | 0 | 1 (Low, approximation in warning) | 0 | |
| **Product total (34)** | **13 fixed, 3 closed = 16 resolved** | **2** | **15** | **1** | |

Open product findings by severity (15): Medium 1 (F-02), Low 9 (F-08, 09, 10, 11, 12, 13, 14, 15 and the FIX-2 approximation), Info 3 (F-17, 18, 19), unrated 2 (PERF-03, PERF-07).

Open versus closed, product side: 16 of 34 resolved (47 %), 2 partly fixed, 15 open, 1 accepted. By severity: Medium 8 of 9 resolved (open: F-02); Low 6 of 15 resolved, 9 open; Info 0 of 3 resolved (no action planned).

## 4. By source (where the defect was found)

| Source | Product findings | Critical / High | Medium | Low | Info | Unrated |
|--------|------------------|-----------------|--------|-----|------|---------|
| Developer browser and script checks, Sprint 0 (BUG-001..003) | 3 | 0 | 1 | 2 | 0 | 0 |
| E2E testing, Playwright pass E2E-1 (BUG-004..006) | 3 | 0 | 1 | 2 | 0 | 0 |
| Load testing, JMeter and NBomber (PERF-01..07) | 7 | 0 | 0 | 0 | 0 | 7 |
| Independent security and quality review (F-01..F-19) | 19 | 0 | 6 | 10 | 3 | 0 |
| Remediation work (FIX-2) | 2 | 0 | 1 | 1 | 0 | 0 |
| Vitest unit and API tests | 0 logged | - | - | - | - | - |

Vitest: no defect is attributed to it in the logs; whether tests failed and were fixed during development is not recorded ("not measured").

## 5. By module (product findings, my grouping by primary module)

| Module / area | Findings | IDs |
|---------------|----------|-----|
| Platform (UI shell, server, scripts, shared http/config/crypto, bootstrap) | 13 | BUG-001..005, F-01, 02, 05, 08, 14, 15, PERF-03, 05 |
| AUT | 4 | F-04, 07, 16, PERF-04 |
| SET | 5 | F-03, 09, 13, FIX-2 manifest head hash, FIX-2 warning approximation |
| Cross-cutting (several modules) | 4 | F-06, 10, 17, 19 |
| BIL | 1 | F-11 |
| INV | 1 | F-12 |
| AUD | 1 | F-18 |
| APT | 1 | PERF-01 |
| PAT | 1 | PERF-02 |
| RPT | 1 | PERF-06 |
| VIS | 1 | BUG-006 |
| Test process (no module) | 1 | PERF-07 |
| **Total** | **34** | |

RX has no finding of its own (touched by F-06, F-10, F-17). Modules with the most findings are the platform layer (38 %) and SET and AUT: the security-sensitive code. Business modules (PAT, APT, VIS, RX, BIL, INV) show almost no functional defects, consistent with 1209 unit and API tests and 211 E2E tests.

## 6. By root-cause category (my classification)

| Category | Count | IDs |
|----------|-------|-----|
| Security or audit control missing or incomplete | 13 | F-02, 03, 04, 05, 06, 07, 08, 10, 13, 14, 15, 16, 18 |
| Performance and capacity | 5 | PERF-01, 02, 03, 04, 06 |
| UI logic, routing and access gating | 5 | BUG-001, 004, 005, 006, F-09 |
| Robustness and error handling | 4 | F-01, F-11, F-12, PERF-05 |
| Configuration, build and scripts | 2 | BUG-002, BUG-003 |
| Integration gap or approximation | 2 | FIX-2 manifest head hash, FIX-2 warning approximation |
| Design decision or code quality | 2 | F-17, F-19 |
| Test gap | 1 | PERF-07 |
| **Total** | **34** | |


## 7. Defect detection by phase

| Phase | Findings | Observation |
|-------|----------|-------------|
| Development (Sprint 0, manual checks) | 3 | cheap fixes, found by the developer's own browser and script runs; only one has an automated regression test (BUG-002) |
| Unit and API tests (Vitest) | 0 logged | strong regression net (1209 tests), no defects attributed |
| E2E UI tests | 3 | all three were UI-layer defects that unit tests could not see (routing, UI gate, message mapping) |
| Performance tests | 7 | all capacity and robustness findings; only found by load tests |
| Independent review | 19 | 6 Medium security gaps (audit, restore, admin, route self-check, denial audit, circuit breaker) that no test had covered |
| Remediation | 2 | found while fixing F-03 (manifest head hash) and in the restore audit warning |

Reading: automated functional testing found few defects (6 in total across bug log), while the independent review and load tests found the more severe ones. SEC, ISO, DEP and PRF catalogue cases (SEC 14, ACC 7 partly, ISO 5, DEP 4, PRF 5) are mostly not executed as test cases, which is where review findings sit. No defect escaped to production: there is no production release (synthetic data, local demo).

## 8. Known issues (KI-01..KI-22)

Status as recorded: Open 16, Accepted 5 (KI-02, 03, 04, 15, 16), Mitigated 1 (KI-11). Of the 16 open, six are security or compliance topics (KI-01 hashing decision needing approval, KI-05, KI-06, KI-07, KI-14, KI-17 key protection). KI-17 is the same issue as F-02 (counted once). KI-18 is stale (see `defect-reports.md`).

## 9. Lessons

1. A single independent review found 19 items, 6 of them Medium, that 1209 unit tests and 211 E2E tests had not exposed: security-control tests (negative and abuse cases) were missing from the automated suites.
2. UI authorization was gated at module level (BUG-005) while the server enforced permissions; server-side deny-by-default (defence in depth) prevented any data exposure, so the defect was Medium and not High.
3. Performance defects needed a representative data volume (10,000 patients); they would not show on the 20-patient E2E seed. Load tests also need a quiet machine: first-pass runs disturbed by concurrent E2E activity had to be discarded.
4. Test-data and framework issues (3-session cap, KI-21) cost time as flakiness; they were fixed at the root, not with sleeps.
5. Several fixes are only verified by unit or API tests, not against a running built app (F-01, F-03, F-06) and bug statuses never reached "Verified"; status documents drifted (traceability matrix, TER-001, test-case files show pre-fix states).

## 10. Recommendations

| # | Recommendation | Addresses |
|---|----------------|-----------|
| 1 | Decide F-02/KI-17 (DPAPI or formal BitLocker acceptance recorded in the approval log) before any real PHI | F-02 |
| 2 | Re-test F-01, F-03, F-06 against a live `dist` instance and move BUG-004..006 to Verified | F-01, 03, 06, BUG-004..006 |
| 3 | Add security and abuse E2E/API tests (SEC cases are not run) and run the load budgets again after PERF-01/02/05/06, including a 30-minute soak and a quiet-machine NBomber stress | PERF-03, PERF-07, TC-SEC |
| 4 | Fix the open Low items in batches: login rate limit keying (F-08), dead settings (F-09), plaintext reasons (F-10), BigInt tax rounding (F-11), expiry trigger (F-12), backup path allow-list (F-13), health detail (F-14), NODE_ENV guard (F-15) | open F items |
| 5 | Add a release checklist item and a production guard for `npm run seed` (F-16 remainder) | F-16 |
| 6 | Refresh `traceability-matrix.md`, `test-execution-report.md` and test-case "Last result" cells from the FIX-1/FIX-2 results | stale documents |
| 7 | When a new defect appears, log it in `bugs/bug-log.md` at once with evidence, and add a regression test (`defect-process.md`) | process |
