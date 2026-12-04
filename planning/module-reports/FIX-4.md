# FIX-4: independent review 2 conditions (Developer and Tester, 2026-12-04)

Source: `planning/reviews/independent-review-2-test-cases.md` (R2-01..R2-18, conditions in section 7). Product behaviour was not changed except the showcase hiding rule in condition 3. No git command was run.

## Result in one view

Last result of the 303 cases after this work (`last-results-summary.json`): **286 Passed, 8 Passed in part, 4 Covered by PERF-2, 3 Manual / not automatable, 2 Not run, 0 Failed.** Before: 293 / 1 / 4 / 3 / 2. Stories: 56 Passed, 9 In progress (before 61 / 4).

Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. (The reviewer's 134 / 17 / 53 were counted over 294 cases that had a passing test, including the in-part ones; the generator now counts over the Passed label only, so the numbers are 128 / 16 / 50.)

## Condition 1: mismatched or weak cases

| Finding | What changed |
|---|---|
| R2-01 TC-BIL-027 | Case reworded: edit rejection is verified; the void role is stated as a spec conflict (BR-BIL-07 Admin only vs API spec and built behaviour Admin and Billing Clerk, DEC-10). Product code untouched. Result now `Passed in part (spec conflict, DEC-10 pending)` (override table in `update-results.mjs`). API spec row for void and the coverage map carry the conflict. |
| R2-02 TC-PAT-024 | Contradicted BR-PAT-06 and TC-PAT-036. Rewritten to what BR-PAT-06 says and what its test checks: the acknowledgment is recorded with who, when and version and audited; a missing one does not block (see TC-PAT-036, TC-PAT-025). The previous "registration blocked" wording is recorded as superseded in the case. Its only test (`clinical-consent.test.ts`) now verifies exactly this, so no unrelated test is credited. Result stays Passed (unit). TC-PAT-036 note updated. |
| R2-03 TC-PAT-022 | `patient-edit-status.test.ts`: the "no delete route" test (about line 201) now carries `TC-PAT-022`; the future-appointments test carries only `TC-PAT-034`; the invalid-edit test carries `TC-PAT-011 TC-PAT-029` (both verified). |
| R2-04 TC-TS-020, TC-TS-012, TC-TS-024 | Marked `Passed in part (wiring checked, tool not installed here)` for 020 and 012; TC-TS-024 `Passed in part (wiring checked, workflow not run on a runner)`. gitleaks is not installed here and no workflow was run, so they were not strengthened beyond the existing static checks. |
| R2-07 TC-INV-020 | New unit test in `dispense-service.test.ts`: the flag is forced on in the database (the table CHECK `is_controlled = 0` is switched off for that one statement; the test first proves the CHECK refuses the plain update), then dispensing is refused with 422 BR-INV-06 and nothing is recorded. The E2E refusal at creation stays. Result stays Passed (E2E + unit). API spec now states refuse-at-creation. |
| R2-08 (partly) | TC-TS-010: the unit test now scans 200 generated people for SSN-shaped values and non-reserved phones. TC-VIS-019: the E2E nurse test (TC-VIS-013) now also carries `TC-VIS-019` (takes effect in the junit after the full Playwright run). TC-BIL-028, TC-TS-023, TC-SET-019 downgraded to Passed in part with the reason in the result text. |
| R2-09 | `security.spec.ts`: TC-SEC-008 now fails when no log file was scanned; the run showed the app logged nothing at LOG_LEVEL=warn, so `testdata/data.json` appEnv `LOG_LEVEL` was set to `info` (the scan was vacuous before). TC-SEC-010 now also asserts `meta.requestId` and a message on the unknown-id error. |
| R2-10 | TC-RPT-012 result text says admin dashboard only (generator `PERF2` table). |
| R2-11 | `specs/api-specification.md`: `cardToken` SIM-APPROVE/SIM-DECLINE, `isControlled` refused with 422, void roles and DEC-10. |
| R2-12 | `id-fixes.md` refreshed (303 cases, results no longer "Not run", TC-ACC-000 has a row, catalogue regenerated, data.json keys exist); "key to be added" notes removed from six case rows; `bugs/bug-log.md` now cites the final run (245 passed, 1 skipped, `verify-e2e3.txt`) and BUG-007/008 fix commit `e858e86`; KI-18 now 98 warnings (also `defect-reports.md`, generated). |
| R2-16 | Deliverable 10: axe sentence says automated scan only, scanned pages and rule set, 200 % zoom simulated. |
| R2-18 | `jmeter.log` is already in `.gitignore` line 34; nothing to do. |

Left as is (reason): R2-05 launcher wording is handled under condition 3. R2-08 TC-AUT-030, TC-INV-019, TC-RPT-015, TC-TS-026, TC-ACC-007 (thin but they do verify the main claim; stronger assertions need design work, listed for the owner). R2-14 (declared overlaps, accepted). R2-15 (owner/BA decisions already listed). R2-17 (caveat kept). Review suggestion to make `update-results.mjs` ignore non-leading ids in titles: not done; titles were fixed instead.

## Condition 2: wording next to the Passed number

`update-results.mjs` now writes `evidenceStatement` and an `evidence` block (unit-only, UI-target without E2E, shared tests, single test) to `last-results-summary.json`, and a `PARTIAL_OVERRIDE` table. The statement is read by `build-dashboard-data.mjs` (dashboard-data.json `lastResult.evidenceStatement`), `build-dashboard.mjs` (headline note and last-result section), `build-test-design-docs.mjs` (catalogue, also now takes test totals from the summary instead of hard-coded numbers) and `build-rtm.mjs` (RTM.md). Hand-written places updated with the new numbers and the statement: `deliverables/README.md`, deliverables 02, 03, 07, 09, 10 READMEs, `07-test-execution/execution-report.md`, `testing/test-execution-report.md` (TER-003), `planning/project-state.md`, `approval-log.md`, `owner-signoff-sheet.md` and their `06-orchestration/evidence` copies. Vitest totals changed 1,248 to 1,253 (5 new tests) in the current-state texts; the FIX-3 history rows keep 1,248. Playwright figures (246 / 245 / 1) are those of the last full run; the full run is yours to repeat.

## Condition 3: showcase account

- Documents corrected (flag OFF by default in the app and in tests; `START-CLINIC-DEMO.bat` turns it ON; any other start keeps it off): `planning/demo-showcase/demo-showcase-notes.md` (and its evidence copy), KI-23, `docs/credentials.md`, `docs/configuration.md`, `src/modules/auth/README.md`, both `project-state.md` copies, `specs/security-design.md` 4.5, CHG-014 in `planning/change-log.md`, deliverable 10. The launcher was not changed.
- Code: `UserService.Require` (used by `GET /users/:id`, update, activate, deactivate, password reset) now answers 404 for a showcase user while the flag is off (read live, like the session check). Role assignment already answered "Unknown role". `DemoAccountCheck.Run` logs one warning line naming `DEMO_SHOWCASE_ENABLED` (with `nodeEnv`, no secrets) when the flag is on.
- Tests (`auth-showcase.test.ts`, 16 tests, was 12): flag off, `/users/:id` read, update, reset (given and generated password), deactivate and activate all 404 and the user row unchanged; assignment of `showcase` gives "Unknown role" and role unchanged; `GET /users` hides `demo`; flag on, read, reset, assign and list work.

## Condition 4: stale text

`id-fixes.md`, `bug-log.md`, KI-18 (98 = real `npm run lint` count) as listed above.

## Real command results (this PC, one process at a time)

| Command | Result |
|---|---|
| `npx tsc --noEmit -p .` | exit 0, no errors |
| `npm run lint` | 0 errors, 98 warnings |
| `npm run deps:check` | no violations (522 modules) |
| `npm test` | first run: 1 failed (my new TC-INV-020 test, the DB CHECK refused the setup; test fixed); final run 103 files, 1,253 tests, all passed |
| `npx vitest run --reporter=json --outputFile=planning/demo-showcase/vitest-results.json` | 1,253 / 1,253 passed, 103 files, success true |
| `npm run build` | succeeded |
| Playwright, targeted: `-g "TC-SEC-008\|TC-SEC-010\|TC-VIS-013"` with `--reporter=list` | first attempt: TC-SEC-008 failed because no log file existed at LOG_LEVEL=warn (the review finding was real); after `LOG_LEVEL=info`: 3 passed. `junit.xml` was backed up and restored so the last full-run file is intact; no process left running |
| `node deliverables/03-traceability/tools/update-results.mjs` | 303 cases, 7 cells changed, results as in the first section |
| `node deliverables/03-traceability/tools/build-rtm.mjs --check` | exit 0, clean |
| `npm run deliverables:dashboard`, `build-test-design-docs.mjs`, `build-coverage-map.mjs`, `build-defect-docs.mjs` | regenerated, no error |

## Not done / for the owner

- The full Playwright suite was not re-run (you run it). After it, `junit.xml` will also carry `TC-VIS-019` and the counts in `last-results-summary.json` may shift by one or two; re-run `npm run deliverables:traceability` and `npm run deliverables:dashboard`. With `LOG_LEVEL=info` the E2E app writes more log lines; no test depends on it.
- gitleaks is still not installed and the CI workflow never ran (no push approved); TC-TS-012/020/024 stay in part until then.
- DEC-10 (who may void) and CHG-013, CHG-014 approvals remain open.
