# Deliverable 8: Defect Management

Regenerated on 2026-12-04 by `tools/build-defect-docs.mjs` (counts derived by script from the bug log, the review remediation table, the known-issues file, FIX-2 and PERF-2; no test was run by it).

| File | Content |
|------|---------|
| `defect-reports.md` | Every defect and finding with ID, title, severity, status, found by, fixed in, evidence: bug log (8), independent review F-01..F-19 with FIX-2 remediation, KI-01..KI-23, PERF-01..PERF-07 with the PERF-2 status |
| `defect-analysis.md` | Counts by severity, status, source, module and root cause; detection by phase; open versus closed; lessons; recommendations |
| `defect-process.md` | How defects are found, logged in `bugs/`, reviewed and fixed in sprints |

Headline numbers:

- Bug log: 8 bugs (5 Low, 3 Medium; 0 Critical, 0 High); BUG-001..003 Closed, BUG-004..006 Verified (2026-12-04), BUG-007 and BUG-008 Fixed (FIX-3, 2026-12-04).
- Independent review 1: 19 findings (6 Medium, 10 Low, 3 Info); 7 fixed (FIX-2), 12 open.
- Known issues: 23 (17 open, 5 accepted, 1 mitigated); performance findings after PERF-2: 7 (4 fixed at 25 users, 1 partly, 1 open, 1 accepted).
- Product-side findings in total: 36 (bugs 8, review 19, PERF 7, FIX-2 extras 2); resolved 20, partly fixed 1, open 14, accepted 1. No Critical or High finding.
- Regenerate: `node deliverables/08-defect-management/tools/build-defect-docs.mjs`.
