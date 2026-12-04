# FIX-3 - BUG-007, BUG-008, TC-APT-022 wording, bug log (2026-12-04)

## Changes
1. BUG-007 (Phone required, no inline error). Root cause: `register-page.tsx` runs the duplicate check first; its schema validates only names and date of birth, so its 400 response carried only those field errors and an empty Phone (and Sex) was never reported. Fix: `patient-form-values.ts` gets `MissingRequiredErrors` ("Phone is required", "Sex is required (F, M, X or U)", the server's own wording) and `MergeFieldErrors` (server messages win); `register-page.tsx` merges them. The shared `TextField` then shows the inline message (role alert), `aria-invalid="true"` and `aria-describedby`, like the other required fields. No layout change beyond the message line; focus handling unchanged (the form has none for the other fields). New unit test `src/modules/patients/tests/patient-form-errors.test.ts` (3 tests; the UI has no component tests, so the logic is tested as pure functions). `test.fixme('BUG-007')` removed from `testing/automation/tests/ux-accessibility.spec.ts`; the assertion is unchanged.
2. BUG-008. `docs/local-deployment-guide.md` corrected (`npm run migrate`, `npm run seed`, `START-CLINIC-DEMO.bat`, `scripts\start-clinic.bat`, PLANNED wording removed). New scripts:
   - `scripts\backup-clinic.bat` + `scripts\backup-clinic.ps1`: the supported path is the Admin API (`POST /api/v1/backups`, needs a session and CSRF token), so the .bat is a safe wrapper that asks for the Administrator user name, password and passphrase (secure prompt, memory only, never written), logs in, creates the backup, prints the result and logs out. If the app is not running or login fails, it prints the manual Settings > Backup steps (and opens the app when it is not running).
   - `scripts\run-load-tests.bat`: checks Java and JMeter (PATH, default locations, `JMETER_HOME`), prints a clear message if missing, then forwards all arguments to `testing\performance\run-load-tests.ps1`.
   - `docs/backup-restore-guide.md` line for the script updated.
   - `tooling-checks.test.ts`: the `it.fails` test is now a normal `it`; the script-file test now expects no missing files; new tests for TC-DEP-003 (backup-clinic content check) and the run-load-tests wrapper. `non-automated.json` entry for TC-DEP-003 removed; `testing/automation-coverage-map.md` regenerated (TC-DEP-003 now Vitest; 303 cases, 294 automated, 9 documented manual); case TC-DEP-003 steps clarified in `tc-isolation-deployment.md`.
3. TC-APT-022: title, steps and expected result in `testing/test-cases/tc-appointments.md` now say start time plus the configured grace (BR-APT-07, AC-APT-006-3/4). No product change. AC-APT-006 coverage unchanged and noted in the traceability matrix: 4 criteria are covered by 3 cases (020 -> -1, 021 -> -2, 022 -> -3 and -4); no case added.
4. `bugs/bug-log.md`: BUG-007 and BUG-008 added to the register and set to Fixed (2026-12-04) with evidence; BUG-004, BUG-005, BUG-006 set to Verified (2026-12-04) citing the full end-to-end run (246 tests: 244 passed, 0 failed, 2 skipped; `planning/demo-showcase/verify-e2e2.txt`).

## Real command results
- `npx tsc --noEmit -p .`: exit 0, no errors.
- `npm run lint`: 0 errors, 98 warnings (existing security-plugin warnings).
- `npm run deps:check`: no dependency violations (522 modules).
- `npm test`: 103 files, 1248 tests, all passed (run before the small `/api/v1` path correction in the backup script test; the two touched test files, 22 tests, were re-run afterwards and passed). No `it.fails` left for BUG-008.
- `npm run build`: success.
- Playwright (targeted: patients, accessibility, module-gaps, ux-accessibility specs, includes the BUG-007 test TC-ACC-004 phone variant): 55 passed, 0 failed, 0 skipped.

## Not done / notes
- `backup-clinic.bat` was not run against a live app with a real admin password (it needs interactive input); its PowerShell parses without errors and its content is checked by TC-DEP-003. A first real run is advisable.
- The full Playwright suite was not run (left to the caller). No git commands were run.
