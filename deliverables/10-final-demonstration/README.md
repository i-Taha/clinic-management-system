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
- 65 user stories (230 points), 210 acceptance criteria, 249 test cases.
- 1,209 unit and API tests passed; 211 Playwright end-to-end tests: 210 passed, 1 skipped; accessibility scans found 0 serious or critical issues.
- Independent review: 19 findings, none critical or high; the review's top findings were fixed, and the master-key protection item (F-02) is open and documented.
- Open items to mention honestly: performance misses at 25 users for patient search, login and the busy mixed workload (fixes made, not re-measured under load); formal approval gates still pending; AI review only, no human audit or legal review; synthetic data only.
