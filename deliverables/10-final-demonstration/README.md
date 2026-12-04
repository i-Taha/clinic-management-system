# Deliverable 10: Final demonstration (working application and AI testing workflow)

## Start everything with one double-click
Double-click **`START-CLINIC-DEMO.bat`** in the project root (`C:\dev_projects\Applied Software Testing\clinic-management-system`). It will:
1. do the first-time setup only if something is missing (packages, build, database, synthetic demo data),
2. start the clinic application (one process, this PC only),
3. open the application in your browser,
4. open `CLINIC-LOGIN-CREDENTIALS.txt` in Notepad with every username and password.

Press any key in the launcher window to stop the clinic. If the clinic is already running, the launcher reuses it and leaves it running.

## Files in this folder
| File | Purpose |
|---|---|
| `demo-script.md` | A 20-minute walkthrough: the application, then the AI-driven testing workflow |
| `demo-checklist.md` | Tick-list to run before the demonstration |
| `troubleshooting.md` | What to do if something does not start |
| `credentials.txt` | Copy of the login file (the original is `CLINIC-LOGIN-CREDENTIALS.txt` in the project root) |

## What the demonstration shows
- **Working application:** ten modules (sign-in and roles, audit, settings, patients, appointments, clinical visits, prescriptions, billing, inventory, reports), encrypted patient fields, role-based access, a tamper-evident audit trail, backup and restore, all with synthetic data.
- **AI-driven testing workflow:** user stories and acceptance criteria, AI-designed test cases, the traceability matrix, the Playwright POM framework, the execution report, defect analysis, the quality dashboard and the collaborating agents.

## Numbers to quote (sources are in the other deliverable folders)
- 65 user stories (230 points), 65 requirements, 210 acceptance criteria, 303 test cases (286 Passed, 8 Passed in part, 4 Covered by PERF-2, 3 Manual, 2 Not run, 0 Failed). Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part.
- 1,253 unit and API tests passed (103 files); 246 Playwright end-to-end tests: 245 passed, 0 failed, 1 skipped (TC-APT-016, conditional), 4.7 min; automated accessibility scans (axe, the scanned pages and rule set only; no manual audit, 200 % zoom simulated by viewport width) found 0 serious or critical issues.
- 8 bugs logged (BUG-001..008), all closed, verified or fixed; no Critical or High finding anywhere.
- Independent review: 19 findings, none critical or high; 7 fixed (FIX-2), 12 open including the master-key protection item (F-02), all documented.
- Performance (PERF-2, 25 users, 2026-12-04): all budgets met except login p95 318 ms against 300 ms (PBKDF2 by design); patient search p95 891 to 52 ms, mixed day p95 1,295 to 88 ms.
- Open items to mention honestly: nothing measured above 25 users, no 30-minute soak, no 50,000-patient volume (PERF-2 used 10,030 patients); formal approval gates still pending (`planning/owner-signoff-sheet.md`); AI review only, no human audit or legal review; synthetic data only; the `demo` showcase account holds every permission (KI-23). The flag `DEMO_SHOWCASE_ENABLED` is OFF by default in the application and in tests; the one-click demo launcher (`START-CLINIC-DEMO.bat`) turns it ON, and running the application any other way keeps it off (see `planning/demo-showcase/`).
