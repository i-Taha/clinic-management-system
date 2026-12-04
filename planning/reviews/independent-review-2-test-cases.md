# Independent review 2: test cases, results, headline numbers, secrets, showcase account

Reviewer: independent Reviewer (`.agents/skills/reviewer.md`). Date: 2026-12-04. Read-only review; this is the only file written.
Verdict: **APPROVE WITH CONDITIONS** (section 7).

## 1. Scope

(a) The 53 test cases added on 2026-12-04 and the re-pointed acceptance-criteria (AC) references (`testing/test-cases/tc-*.md`, `specs/ba/acceptance-criteria.md`, `deliverables/03-traceability/id-fixes.md`).
(b) The claim "293 of 303 cases Passed", the counts in `last-results-summary.json`, `junit.xml` (246 / 245 / 1) and `vitest-results.json` (1,248).
(c) Consistency of headline numbers across the deliverables, TER-003, the bug log and the dashboard data.
(d) Claims that need qualification.
(e) Secrets in the project tree.
(f) The `demo` showcase account (flag-off safeguards, residual risk).

## 2. Method

All checks were done by reading files and by small read-only Node scripts (kept in the scratchpad, not in the project). No git command, app, Playwright, load test or npm script was run.

1. Parsed all `tc-*.md` rows (303, 303 unique ids, no duplicates) and `rtm.csv` (303 rows).
2. Rebuilt the evidence per case from `junit.xml` and `vitest-results.json` with the same id regex as `update-results.mjs`: a case is "Passed" when every test whose title contains its id passed. 160 cases have a Playwright test, 231 have a Vitest test (in titles or describe names), 9 have none (3 manual, 4 PERF-2, 2 not run).
3. Checked mechanically that all 210 ACs name existing TCs of their own story (0 problems), and read about 22 randomly chosen re-pointed ACs against the TC title, steps and expected result.
4. Drew a seeded random sample of 42 cases (14 new, 10 Sec, 5 A11y, 5 Vitest-only not new, 8 other; categories overlap) and opened the actual test that carries each id. A further 24 new cases were checked at least at title level, and 11 of them were opened. Verdicts below say "opened" or "title only".
5. Compared numbers across `deliverables/README.md`, `01..10`, `testing/test-execution-report.md` (TER-003), `bugs/bug-log.md`, `dashboard-data.json`, `last-results-summary.json`, `rtm.csv`.
6. Searched the tree (excluding node_modules, dist, data, reports, .git, playwright-report, test-results) for private keys, token formats and password literals.
7. Read `planning/demo-showcase/demo-showcase-notes.md`, `specs/security-design.md` 4.5, `START-CLINIC-DEMO.bat` and the auth code (`auth-service.ts`, `session-service.ts`, `role-repository.ts`, `user-repository.ts`, `staff-profile-repository.ts`, `user-service.ts`, `demo-accounts.ts`, `auth-showcase.test.ts`).

## 3. Sample and verdicts

Legend: OK = assertions verify what the case says. PARTIAL = verifies part of it. WEAK = passes but is too thin for the claim. MISMATCH = the tagged test does not verify the case (or contradicts it).

### 3.1 New cases (sample of 14 drawn at random, all opened)

| Case | Test carrying the id | Verdict |
|---|---|---|
| TC-BIL-028 tax 0 | `tax-calculator.test.ts:33` pure function `CalculateTax(123456, 0) = 0` | WEAK: case says set tax rate 0 in settings and total an invoice (API); only the function is tested |
| TC-APT-023 deactivated patient | `booking.test.ts:80` 422 + "deactivated", 404 for unknown | OK |
| TC-APT-025 adjacent slots | `booking.test.ts:237` two back-to-back bookings 201 (same patient/doctor, third other doctor) | OK |
| TC-BIL-031 draft print | `module-gaps.spec.ts:64` opens print view of a Draft, expects text "DRAFT" | OK |
| TC-TS-022 circular dependency | `tooling-checks.test.ts:109` runs dependency-cruiser on a real A<->B fixture | OK |
| TC-TS-024 lint error stops workflow | `tooling-checks.test.ts:138` reads `ci.yml`, checks lint runs before build/test and no deploy step | WEAK: static ordering of YAML lines; the workflow was never run on a lint-error commit (case step "run the workflow") |
| TC-VIS-019 nurse 403, vitals work | `notes.test.ts:64` nurse/receptionist/billing/pharmacist get 403 on notes | PARTIAL: the "vitals entry still works" half is not asserted here (E2E TC-VIS-013 does it, but carries another id) |
| TC-TS-020 pre-commit blocks secret | `tooling-checks.test.ts:156` checks the hook file contains `gitleaks protect --staged ... exit 1` | MISMATCH: text check only; the hook skips the scan when gitleaks is missing (`.githooks/pre-commit:8-12`) and the test file itself says gitleaks is not installed here |
| TC-INV-020 controlled item cannot be dispensed | `module-gaps.spec.ts:107` creating an item with `isControlled:true` returns 422 | MISMATCH: tests refusal at item creation; the dispense guard (`dispense-service.ts:133`) is not tested under this id (AC-INV-004-4 says dispensing is blocked) |
| TC-INV-019 deactivated item | `module-gaps.spec.ts:88` prescription for deactivated item refused (400/409/422); item still readable, `isActive=false` | PARTIAL: "history is kept" not asserted (only that the item is readable) |
| TC-APT-026 queue refresh <= 30 s | `module-gaps.spec.ts:22` walk-in created via another session, `ExpectWaitingWithin(name, 30000)` with no reload | OK (the app refreshes every 10 s, `QUEUE_REFRESH_MS`; the text match is page-wide, not column-specific) |
| TC-AUT-031 receptionist 403 and audited | `visits/tests/rbac-audit.test.ts:64` every route, every role lacking the permission: 403 and `rbac.denied` audited | OK (uses the test harness `x-test-role` and `ROLE_PERMISSIONS` from the harness; that this equals the production matrix is not verified) |
| TC-TS-023 second launch | `launcher-support.test.ts:27` tests the lock helper (live holder blocks, stale lock taken over) | WEAK: library only; `START-CLINIC-DEMO.bat` / start-clinic.bat "opens the existing URL" is not exercised (the sibling case TC-TS-006 is Manual for similar reasons) |
| TC-BIL-027 issued invoice immutable, only Admin voids | E2E `billing.spec.ts:59` **billing clerk voids a Draft** and sees Void; unit `invoice-api.test.ts:75` edit of issued = 409, Admin void ok | MISMATCH: the E2E shows the opposite of "only Admin can void"; the unit test never tries a clerk void. See R2-01 |

### 3.2 Further new cases examined

| Case | Verdict |
|---|---|
| TC-PAT-036 banner, work not blocked (opened, `patients.spec.ts:57`) | PARTIAL: registers a patient without acknowledgment and finds the text anywhere on the page; "work not blocked" is checked only by an untagged unit test. Contradicts TC-PAT-024 (R2-02) |
| TC-PAT-037, TC-PAT-038 (opened, `patient-search-masking.test.ts:189,149`) | OK (doctor/nurse/receptionist full view; billing list lacks DOB, address, notes, no key present; raw-body test exists untagged at :174) |
| TC-PAT-028, TC-PAT-029, TC-PAT-034 (opened, `patient-search-masking.test.ts:105`, `patient-edit-status.test.ts:78,179`) | 028 OK; 029 PARTIAL (API 400 on `mrn`; UI read-only not tested); 034 PARTIAL (blocked case only; "then allowed after cancelling" not tested; check is stubbed with `RegisterFutureAppointmentCheck(() => true)`) |
| TC-AUT-029, TC-AUT-030, TC-AUT-034 (opened) | 029 OK (generic message; "same response shape" only via message string); 030 WEAK (`rbac-audit.test.ts:79` asserts `not.toBe(403)` for the first role holding each permission, not 200 and not necessarily Doctor); 034 OK (4 x 10 min activity beyond a 15-min idle limit) |
| TC-SET-019 no automatic purge (opened, `encryption-retention.test.ts:161`) | WEAK: inserts one patient, calls review and a settings PUT, counts one row; no aged record, no start-up or scheduled job. Cannot fail unless someone adds a purge to those two calls |
| TC-RPT-013 (opened) OK (revenue report, not "appointment report" as the case says); TC-TS-026 (opened, `data-provider.spec.ts:69`) PARTIAL: static scan for literal host/port instead of "change baseUrl and run the suite" |
| TC-BIL-029 (opened, E2E + `payment-api.test.ts:47`) | OK (decline via `cardToken: 'SIM-DECLINE'`, balance unchanged, audited). The token is not in `specs/api-specification.md` (R2-11) |
| TC-RX-017, TC-RPT-015 (opened) | 017 OK (403); 015 WEAK (print media hides the nav and the heading remains; "print-friendly layout" is not otherwise checked) |
| TC-AUD-015, TC-AUD-016, TC-AUT-032, TC-AUT-033, TC-AUT-035, TC-PAT-031, TC-PAT-032, TC-PAT-033, TC-PAT-035, TC-VIS-020/021/022, TC-RX-016/018, TC-BIL-026/030, TC-RPT-014, TC-APT-024, TC-TS-019/021/025 | title level only: titles of the carrying tests match the case wording. TC-AUD-015 is carried by `audit-writer.test.ts` (writer throws) and `booking.test.ts` (appointment rollback), not by a "open a patient record" test |

### 3.3 Security cases (10 sampled, all opened)

| Case | Verdict |
|---|---|
| TC-AUT-020 salted hashes (`user-management.test.ts:92`) | OK (algorithm, iterations, different salt and hash) |
| TC-SEC-005 cookie flags (`security.spec.ts:122`) | OK |
| TC-SEC-008 no secrets in logs (`security.spec.ts:150`) | WEAK: if the logs folder is missing or empty the loop is skipped and the test passes (only an annotation records the file count). The Vitest redaction test is a good second leg |
| TC-SEC-010 no stack trace (`security.spec.ts:170`) | PARTIAL: 4xx responses only; "generic message with correlation id" not asserted; the 500 path is covered by the Vitest middleware test |
| TC-SEC-002 stored XSS (`security.spec.ts:76`) | OK (payload visible as text, flag not set) |
| TC-SEC-001 SQL injection (`security.spec.ts:34`) | OK (positive control, widening checks, login, create, table survives) |
| TC-SEC-012 session fixation (`security.spec.ts:208`) + Vitest | OK |
| TC-RPT-011 CSV formula injection (`export.test.ts:92`) | PARTIAL: tests the inventory stock export with four payloads, not "patient with =HYPERLINK in name"; the rule is the same |
| TC-PAT-009 SQL metacharacters (`patient-search-masking.test.ts:90`) | OK |
| TC-AUT-009 401 without session (`rbac.spec.ts:38` + Vitest) | OK (GET only, endpoints from data.json) |

### 3.4 Accessibility cases (5 sampled, all opened)

TC-ACC-000 scanner sanity (injects an image without alt text, expects `image-alt`): OK. TC-ACC-001 login axe (`RunAxeScan` filters serious/critical, tags wcag2a/aa/21a/21aa): OK. TC-ACC-002 (13 pages scanned, waits for heading and idle network): OK. TC-ACC-003 keyboard order on login and register form: OK (visible focus is not asserted). TC-ACC-004 required fields announced in a live region and linked by `aria-describedby`/`aria-invalid`: OK. Also opened TC-ACC-007: PARTIAL (a half-width viewport stands in for 200 % zoom). Automated axe only (see R2-16).

### 3.5 Cases that rely only on a Vitest title (5 sampled, not new)

| Case | Verdict |
|---|---|
| TC-INV-018 | PARTIAL-OK: item above reorder level not listed; case target is UI, test is service level |
| TC-AUT-022 | OK (lock expires at 15 min, login works at +1 ms boundary) |
| TC-ISO-005 | OK (dependency-cruiser on the real tree, no cycles) |
| TC-VIS-016 | OK (nurse 403, DB triggers refuse UPDATE and DELETE of addenda) |
| TC-APT-004 | PARTIAL: tagged on a whole `describe` (8 tests); only the time-off tests concern "exception date" |

### 3.6 Other (8 sampled)

TC-RX-002 OK; TC-AUT-011 OK; TC-SET-007 OK (title only for the unit assertion list, not opened beyond title); TC-TS-017 title only; TC-PAT-010 OK (Vitest history of field names, user, reason; E2E UI); **TC-PAT-022 MISMATCH** (R2-03); **TC-TS-010 WEAK** (`launcher-support.test.ts:71` asserts phone `555-01xx` and `@example.com` for one `Person(3)`; no SSN-pattern scan); TC-TS-007 PARTIAL (port helpers, not a start on an occupied port).

Sample result: 42 cases; OK 25, PARTIAL 7, WEAK 5, MISMATCH 4 (TC-TS-020, TC-INV-020, TC-BIL-027, TC-PAT-022), 1 judged at title level only (TC-TS-017). No test was tautological in the sense of `expect(true)` (searched `src` and `testing/automation`: none); two tests were found to be too weak to carry their case.

## 4. Findings

| ID | Sev | Location | Evidence | Recommended fix |
|---|---|---|---|---|
| R2-01 | Medium | `testing/test-cases/tc-billing.md:27`; `testing/automation/tests/billing.spec.ts:59-67`; `src/modules/billing/tests/invoice-api.test.ts:75-85`; `specs/api-specification.md:142` vs `specs/ba/business-rules.md:104` | TC-BIL-027 (AC-BIL-002-4, BR-BIL-07 assumption A27: only Admin voids) is "Passed (E2E)". The E2E test signs in as **billing clerk**, voids a **Draft** and expects Void. The unit test never tries a clerk void. The API spec lists `invoices.void` for roles A,B (Admin and Billing). The case itself notes "implementation lets Billing Clerk void" (CHG-012). Passed therefore does not verify the AC and the specs contradict each other | Owner/BA to decide (BR-BIL-07 vs API spec). Until then set TC-BIL-027 to "Passed in part" or add a test: clerk void of an Issued invoice (expect 403 if the rule stands) |
| R2-02 | Medium | `tc-patients.md:73-74` (TC-PAT-024, TC-PAT-036); `specs/ba/business-rules.md:52` (BR-PAT-06); `clinical-consent.test.ts:218` | TC-PAT-024 expects "registration cannot finish without acknowledgment status" (error `ackRequired`) and is Passed, but its only test (`clinical-consent.test.ts:218`) records an acknowledgment. BR-PAT-06 and TC-PAT-036 say a missing acknowledgment must not block; E2E TC-PAT-036 registers without one successfully. The two cases contradict each other and TC-PAT-024's expected result is not checked | Resolve with BA (BR-PAT-06 says no blocking): rewrite or retire TC-PAT-024; remove its Passed result until a test checks its stated expectation |
| R2-03 | Medium | `src/modules/patients/tests/patient-edit-status.test.ts:179` (also `:78`) | The test titled "TC-PAT-022/AC-006-3: blocked while future appointments exist ... (TC-PAT-034)" credits **TC-PAT-022** ("No hard-delete endpoint exists", DELETE returns 404/405). The test that actually checks this (`:201` "G-07: there is no delete route") carries no id. Same pattern at `:78`, "TC-PAT-011/AC-003-2 ... (TC-PAT-029)" credits TC-PAT-011 (invalid phone edit), which the test does cover by luck. The id regex credits any id mentioned in a title | Tag `:201` with TC-PAT-022 and remove it from `:179`; ban "TC-X/AC-Y" cross-references in titles or make `update-results.mjs` ignore ids that are not the leading id of the title |
| R2-04 | Medium | `tooling-checks.test.ts:138,151,156`; `.githooks/pre-commit:8-12`; `tc-isolation-deployment.md:17,49,50` | TC-TS-020 (hook blocks a staged secret), TC-TS-012 (CI secret scan) and TC-TS-024 (workflow fails at lint) are Passed on static text checks. The hook skips the secret scan with a note when gitleaks is not installed, the test file states gitleaks is not installed, and no workflow run exists (push needs approval, G-22). The control "blocks the commit" has not been shown to work on this machine | Mark these three "Passed in part (static wiring only)" or "Not run"; install gitleaks and add a planted-fixture run; run the workflow once when a push is approved |
| R2-05 | Medium | `START-CLINIC-DEMO.bat:70`; `planning/demo-showcase/demo-showcase-notes.md` ("Launcher does not set the flag"); `bugs/known-issues-and-risks.md` KI-23; `docs/credentials.md:16`; `planning/project-state.md:34` | The one-click launcher sets `DEMO_SHOWCASE_ENABLED=true` on every start (committed in 238d2e1). Every document says the flag is off by default and the launcher does not set it. In the normal way the project is demonstrated the safeguards are therefore switched off and the `demo` account (every permission, published password) is live. Exposure is limited to loopback (`HOST=127.0.0.1`, G-16) and synthetic data | Correct the notes, KI-23, project-state and security-design 4.5 to say the demo launcher enables it; or make the launcher ask or take a switch; keep `start-clinic.bat` free of the flag |
| R2-06 | Medium | `last-results-summary.json` `byResult`; `testing/test-execution-report.md` TER-003 section 2; `deliverables/README.md` "Known gaps" | "Passed" means a test whose title carries the id passed. Computed from the result files: 294 cases have a passing test; 134 of them rest on Vitest only; 17 cases whose automation target is "UI" (for example TC-AUT-034, TC-PAT-031, TC-PAT-032, TC-APT-004, TC-INV-018, TC-RX-007, TC-RPT-004/006/008, TC-VIS-017) and 21 with target "UI+API" have no E2E test; 168 rest on a single test; 53 rest only on tests shared with other ids; some on a whole `describe` tag. The docs already say "not that the test asserts everything", but the dashboard and deliverable 10 headline "293 Passed (96.7 %)" and "Numbers to quote" omit it | Add an "evidence level" column or a second count (E2E / API-unit / static), quote "293 cases have a passing test carrying their id; 134 at unit level only", and list the 17 UI-target cases as "unit only" |
| R2-07 | Low | `module-gaps.spec.ts:107`; `tc-inventory.md:43` | See 3.1: TC-INV-020 shows creation of a controlled item is refused, not that dispensing is blocked. The product behaviour tested (refuse at catalogue, 422) is not in the API spec or BR-INV-06 (which says "cannot be dispensed") | Add a test that dispenses a flagged item (seed it directly) and tag it; align BR/API spec with refuse-at-creation |
| R2-08 | Low | TC-BIL-028, TC-TS-023, TC-TS-010, TC-SET-019, TC-AUT-030, TC-VIS-019, TC-INV-019, TC-RPT-015, TC-TS-026, TC-ACC-007 (locations in section 3) | Passing but thinner than the case (pure function; lock helper only; no SSN scan; no aged record; `not.toBe(403)` instead of 200; vitals half untagged; history not asserted; print layout only nav hidden; static scan; viewport for zoom) | Strengthen or reword the expected results; tag the E2E vitals test with TC-VIS-019 |
| R2-09 | Low | `security.spec.ts:150-167`, `:170-190` | TC-SEC-008 passes if no log files exist (annotation only); TC-SEC-010 does not trigger a 5xx and does not check the correlation id | Assert at least one log file was scanned; add the correlation id assertion |
| R2-10 | Low | `tc-reports.md:14` (TC-RPT-012); `testing/performance/jmeter/clinic-load.jmx` ("PF-05 Dashboard + reports (admin)"); `PERF-2.md` | TC-RPT-012 says every role dashboard at 25 users; the run loaded `/dashboard` as admin only (p95 335 ms is correct in `summary.json`). The four "Covered by PERF-2" cases rest on one run per profile, no repeats, run-to-run differences of tens of percent (PERF-2.md says so) | Say "admin dashboard" in the result text; keep "Covered by" separate from "Passed" in every headline (the headline already does) |
| R2-11 | Low | `specs/api-specification.md` (`POST /invoices/:id/payments`, `POST /inventory/items`, `POST /invoices/:id/void`) | Tests rely on parameters and behaviour not in the API spec: `cardToken` `SIM-APPROVE/SIM-DECLINE`, `isControlled` refused with 422, who may void | Update the API spec so the test cases can be judged against it |
| R2-12 | Low | `deliverables/03-traceability/id-fixes.md:3,13,183,287,534-541`; `bugs/bug-log.md:50,97,100`; new case rows (`tc-patients.md` TC-PAT-030/034, `tc-visits.md` TC-VIS-021, `tc-prescriptions.md` TC-RX-016, `tc-billing.md` TC-BIL-029) | id-fixes still says 302 cases (actual 303: TC-ACC-000 now has a row), "all Not run" (all 53 now carry results), "TC-ACC-000 has no case", the catalogue "lags" (it is regenerated, 303), "pending approval". bug-log cites "246: 244 passed, 2 skipped" (final: 245/1; the dashboard and TER-003 both disclose this) and "Fix commit: uncommitted" for BUG-007/008 (HEAD e858e86 is the fix commit). New case rows still say "key to be added to data.json" although the keys exist (checked 45 keys in `data.json`) | Refresh the text; remove the "key to be added" notes |
| R2-13 | Low | `auth-service.ts:46`, `session-service.ts:86`, `user-service.ts:196-199`, `config-loader.ts:70`, `auth-showcase.test.ts:54-103` | Showcase flag-off safeguards, see section 6: gated at login and at session resolution plus list filters; but `Require(id)` is not gated, the role and its full permission mapping stay in the DB while off, no production guard exists, and the flag-off tests do not cover `/users/:id`, reset or deactivate for `demo` | See section 6 |
| R2-14 | Low | `tc-visits.md` TC-VIS-023 vs TC-VIS-018; TC-APT-023 vs TC-PAT-021; TC-TS-025 vs TC-ACC-001/002; TC-PAT-031 vs TC-PAT-014; TC-AUT-032 vs TC-SEC-014; TC-BIL-030 vs TC-RPT-006 | New cases overlap existing ones; for the first four pairs one test carries both ids, so two "Passed" results come from one assertion set. Each overlap is declared in the case notes | Accept as documented overlaps, but do not count them as independent coverage |
| R2-15 | Info | `id-fixes.md` section 6 (16 rows); AC-APT-006-3/4 vs TC-APT-022; AC types | 16 ACs still map to cases that cover them only in part (for example 128-char password length not tested; TC-AUT-025/027/028 use Nurse and Billing Clerk where the AC names Doctor and Receptionist). AC-APT-006 says no-show after the start time, the case and BR say after the end. Some AC types differ from the case type (AC-BIL-002-4 "Positive", case Neg). The 210/210 mapping itself is mechanically correct | Owner/BA decisions already listed |
| R2-16 | Info | `deliverables/10-final-demonstration/README.md:26`; `dashboard.html` | "axe found 0 serious or critical issues" is true for the scanned pages and rule set; axe covers only part of WCAG, no manual audit, 200 % zoom is simulated by viewport width | Add "automated scan only" to the sentence |
| R2-17 | Info | `appointments.spec.ts:180`, `security.spec.ts:146`; `junit.xml:71` | The single skip (TC-APT-016) is time-of-day dependent, TC-SEC-007 skips if the PC has no LAN address; the number "1 skipped" will differ on other runs. One run only, no flakiness data (the dashboard says so) | None needed; keep the caveat |
| R2-18 | Info | `data/keys/master.key` (exists, 44 bytes); `testing/performance/jmeter/jmeter.log` | Key file is git-ignored (`.gitignore` `*.key`, `/data/`) and `.git/index` has no entry for it; I did not open it. The JMeter log contains the local Windows user path and is not in the git index | Optional: delete or ignore the log |

Counts: Critical 0, High 0, Medium 6, Low 8, Info 4 (18 findings).

## 5. Items verified OK

- Numbers: `junit.xml` has 246 testcases, 1 skipped (TC-APT-016, own guard), 0 failures, 0 errors, 246 unique names; header matches. `vitest-results.json`: 1,248 total, 1,248 passed, 0 failed, 0 pending, 314 suites, 103 result files; `src` holds 103 `*.test.ts` files; `success: true`. `last-results-summary.json` matches both (and says 303 cases; byResult 293 / 1 / 3 / 4 / 2 = 303; 126 cases with several tests).
- Freshness: no file under `src`, `database`, `scripts`, `testing/automation/tests` or `testing/automation/src` is newer than `junit.xml` (19:01) or `vitest-results.json` (19:47), so the results describe the current code.
- Skips and fixmes: no `it.skip`, `.fails`, `.todo` or `test.fixme` remains in `src` or the specs; the E2E-2 note about 2 skipped / 1 expected fail is history (earlier runs, `verify-vitest.txt` 1,243 tests, 102 files).
- AC references: all 210 ACs name existing TCs of their own story (script, 0 problems). The 22 re-pointed ACs I read against case text fit (AC-AUT-001-3 to TC-AUT-029, AC-PAT-003-2 to TC-PAT-029, AC-AUD-001-5 to TC-AUD-004, etc.); the new cases follow their AC wording and add no new product rule except where noted (R2-01, R2-07, R2-11). Declared deviations are flagged inside the case notes.
- Headline numbers agree across `deliverables/README.md`, 01-10, TER-003, `rtm.csv`, `dashboard-data.json`: 65 stories (58+7, 230 points), 210 ACs, 303 cases, 293/1/4/3/2, Playwright 246/245/0/1, Vitest 1,248 in 103 files, 21 spec files, 20 page objects, 59 scenarios, 8 bugs (3 Closed, 3 Verified, 2 Fixed), 96.7 % = 293/303, 99.6 % = 245/246, 23 known issues (KI-01..KI-23). The only conflicting figures are the old ones in the bug log (R2-12), which the dashboard and TER-003 disclose.
- PERF-2 figures checked: dashboard p95 335 ms in `jmeter-load25-pf05-20261204-190614/summary.json`; run folders named in the case results exist.
- Secrets: no private-key blocks, cloud or code-host tokens, JWTs or API-key formats in the tree. Password literals are only the documented synthetic accounts (`docs/credentials.md`), test-only values and canaries in tests and `data.json`. No `.env` file other than `.env.example` (placeholders). Pre-commit hook and CI run gitleaks when available.

## 6. The `demo` showcase account

What I verified in code:
- Flag read once from `DEMO_SHOWCASE_ENABLED` (`config-loader.ts:70`), default false, unparsable values (for example "maybe") give false; `"1"` and `"true"` give true.
- Login (`auth-service.ts:35-61`): the password is verified first, so timing is the same as a wrong password; a showcase user with the flag off gets the generic 401 (`InvalidCredentials`, same code and message as a wrong password, test at `auth-showcase.test.ts:60`), is audited as `auth.login.failed` "showcase role disabled" with no password, and does not count toward lockout.
- Sessions (`session-service.ts:86`): a showcase session is revoked and not resolved when the flag is off, so all authenticated routes fail (test at `:97`). Every route resolves sessions through this one function.
- Role hidden and not assignable (`role-repository.ts`): `ListWithPermissions` filters it, `Exists` returns false, so create and update with `showcase` return "Unknown role" (tested). User list and doctor list exclude it (`user-repository.ts:54`, `staff-profile-repository.ts:62`; the doctor list is tested, the user list only indirectly through the unchanged user-count tests).
- Password policy not weakened (tested with the real policy). Banner returned at login and `/auth/me`. Showcase may carry a doctor profile (`user-service.ts:218`).

Judgement: the flag-off safeguards are sound for what they claim: login refused, role hidden, role not assignable, open sessions killed. Two independent gates (login and session resolution) stop a sign-in, and a bad flag value fails closed. I did not run the app; this is a code and test reading.

Residual risks:
1. The launcher turns the flag on (R2-05), so in the normal demo flow the account is live; the documents say otherwise.
2. The `demo` user (active, role mapped to every permission, doctor profile, password published in `docs/credentials.md`, `CLINIC-LOGIN-CREDENTIALS.txt`, `deliverables/10-final-demonstration/credentials.txt`) is created by the seed whether or not the flag is on. If the flag is ever set on a machine with real data, one known credential reads and changes all PHI and settings (KI-23). There is no production guard (no refusal when `NODE_ENV=production` and the flag is on) and no startup banner other than the default-password log line. The `npm run seed` production guard (F-16 remainder) is still open.
3. `UserService.Require(id)` (`user-service.ts:196`) does not hide the showcase user, so with the flag off an Admin who knows the id (it appears in audit entries) can still read, reset the password of, deactivate or change the role of `demo` through `/users/:id`. Not catastrophic (an Admin can do more), but "hidden" is only a list filter, and it is untested.
4. With the flag on, an Admin (`users.manage`) can assign the role to any user; accepted and documented.
5. Separation-of-duty is enforced in services as claimed in 4.5 (refund approver, signed note, author signs), but the writes by `demo` were not exercised in the smoke test; this review did not exercise them either.
6. CHG-014 is still pending owner approval and the notes say the patch was made in a worktree; the code is in HEAD (238d2e1) and in the working tree, so "nothing committed" in the notes is stale.

## 7. Overall verdict

**Approve with conditions.** The counts are real and current (246 / 245 / 1, 1,248, 293 of 303), the AC to TC mapping is mechanically clean, the new cases follow their ACs and nothing was invented beyond three spec gaps, and no secrets were found. The weaknesses are in what "Passed" means and in four cases whose passing test does not verify the case.

Conditions before the numbers are quoted as verified:
1. Correct or downgrade TC-BIL-027, TC-PAT-024, TC-PAT-022, TC-TS-020 (and TC-TS-012/TC-TS-024), TC-INV-020 (R2-01 to R2-04, R2-07); re-run `update-results.mjs` afterwards (expected: 293 falls by up to 5, "Passed in part" rises).
2. State "Passed = a test carrying the id passed; 134 at unit level only; 17 UI-target cases unit only" next to the 293 in the dashboard and deliverable 10 (R2-06).
3. Fix the documents that say the launcher does not enable the showcase flag, or change the launcher (R2-05); add the missing flag-off tests (`GET/PATCH /users/:id` for `demo`) or document the gap (R2-13).
4. Refresh the stale text in `id-fixes.md` and `bug-log.md` (R2-12).

## 8. Unverified

- Whether the production RBAC matrix equals `ROLE_PERMISSIONS` in the visits test harness (TC-AUT-031).
- Behaviour of the running app, the showcase flag, the launcher and any E2E (nothing was run); `verify-*.txt` files were read, not reproduced.
- About 235 of the 303 cases were not opened; the 293 "Passed" were checked only by recomputing the rule from the two result files, not by re-executing.
- Whether `id-fixes.md` changed only the TC references inside the AC lines (no diff available without git).
- Git tracking status beyond a search of `.git/index` (no `master.key`, no `.vs/`, no `jmeter.log` entries); `data/keys/master.key` content was deliberately not read.
- PERF-2 figures other than the PF-05 dashboard p95 (login 318 ms, mixed-day 0.69 % errors, memory) were not recomputed.
- Whether the `.github/workflows/ci.yml` pipeline ever ran on a hosted runner (it has not been pushed, per G-22).
