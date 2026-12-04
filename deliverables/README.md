# Clinic Management System: project deliverables

Everything here describes the **Clinic Management System** (educational project, synthetic data only). Each deliverable has its own folder with a README; open the README first.

| # | Deliverable | Expected form | Folder | Status |
|---|-------------|---------------|--------|--------|
| 1 | Specifications | User stories | `01-specifications/` | Met: 65 user stories (230 points), 65 functional requirements, 210 acceptance criteria |
| 2 | AI test design | Test scenarios and test cases | `02-ai-test-design/` | Met: scenarios per module M1 to M10, catalogue of 249 test cases, produced by the tester agent from the acceptance criteria |
| 3 | Traceability | RTM | `03-traceability/` | Met with stated gaps: requirement to story to criteria to test case to Playwright test to result (`RTM.md`, `rtm.csv`); gaps in `coverage-summary.md` |
| 4 | Automation framework | Working Playwright scripts with POM | `04-automation-framework/` | Met: Playwright + TypeScript, 20 page objects, one `data.json`, 211 tests (210 passed, 1 skipped) |
| 5 | AI agents | Collaborating agents | `05-ai-agents/` | Met: eight role agents and the task agents that built, tested and reviewed the system |
| 6 | Orchestration | Working end-to-end workflow (optional) | `06-orchestration/` | Met: planning, parallel build, integration, testing, fixing, review, local deployment; formal acceptance gates still pending |
| 7 | Test execution | Automated execution report | `07-test-execution/` | Met: `execution-report.md` (unit and API 1,209 passed; end to end 210 passed, 1 skipped; performance budgets 2 met, 4 partly, 1 missed, 1 not run) |
| 8 | Defect management | Defect reports and analysis | `08-defect-management/` | Met: 6 bugs, 19 review findings, 22 known issues, 7 performance findings; no critical or high findings; analysis in `defect-analysis.md` |
| 9 | Quality dashboard | Coverage, pass rate, failures (optional) | `09-quality-dashboard/` | Met: open `dashboard.html` in a browser (works offline) |
| 10 | Final demonstration | Working application and AI testing workflow | `10-final-demonstration/` | Met: one-click launcher, credentials file, demo script |

## Start the application
Double-click **`START-CLINIC-DEMO.bat`** in the project root. It sets up on first use, starts the clinic, opens it in the browser and opens `CLINIC-LOGIN-CREDENTIALS.txt` (all usernames and passwords). Press any key in the launcher window to stop it.

## Known gaps (stated honestly)
- Traceability by ID is imperfect in the original documents: 11 of 210 acceptance criteria name a test case that does not exist and 47 name one that belongs to another story; the RTM resolves this from the test-case files (`03-traceability/coverage-summary.md`).
- 132 of 249 test cases have no Playwright test by ID; 87 have no automated reference at all.
- Performance budgets at 25 users were missed for patient search, login and the busy mixed workload; fixes were made but not re-measured under load.
- Some older project documents are stale (the first execution report, test-case "last result" cells); `testing/test-execution-report.md` now has a current section (TER-002) and the deliverables carry the corrected figures. The dashboard shows both the 210 criteria in the specs and the 133 in the old matrix ranges.
- Formal sprint acceptance gates are pending; reviews were done by AI agents, with no human audit or legal review; the system is a demonstration, not a certification.
