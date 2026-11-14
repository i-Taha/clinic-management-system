# Sprint 6 Retrospective (Reports, restore, module toggles)

Written by: Project Manager, 2026-11-15, from `module-reports/RPT.md`, `SET.md`, `INTEGRATION-1.md`. Status: DRAFT, Gate 8 not approved. S6 was not a time-boxed sprint (module build 2026-11-14).

## 1. Sprint summary
- Goal: dashboards, reports, restore, module toggles. Met at backend level; RPT initially ran on fake query ports and was wired to real RX/BIL/AUD data in INTEGRATION-1.
- Delivered (not accepted): US-RPT-001..005, US-SET-002, US-SET-004 (23 pts).

## 2. Planned vs completed
| Measure | Planned | Actual |
|---------|---------|--------|
| Story points | 23 | 23 delivered, 0 accepted |
| Stories | 7 | 7 delivered |
| Velocity (accepted points) | 23 | 0 |
| Carry-over points | 0 | 0 |

## 3. Quality results
- RPT 81 tests (services 96 to 100%); RPT also added 5 small report-query registrations in other modules (each with a test); INTEGRATION-1 added RX 7, BIL 13, AUD 5 tests; full suite then 94 files, 1,184 tests, 0 failed. E2E reports 10 passed, module disable 1.
- Defects: none logged in-sprint.
- Security and compliance: exports audited with reason, CSV formula injection neutralised, row cap 5,000.
- Performance: dashboard 360 ms, revenue 347 to 421 ms, outstanding 305 ms at 25 users (pass) but `revenue?groupBy=doctor` is costly and `reports/outstanding` was unpaged until FIX-1 (PERF-06).

## 4. What went well
- Report queries are read-only ports, so RPT never reads foreign tables.
- Degrade-to-"Not available" design let RPT ship before RX/BIL existed.

## 5. What did not go well
- RPT edited five other modules' `index.ts` (one import and one call each), the only cross-module edits in the build; they worked but break the "touch only your module" rule agreed for parallel work.
- Day boundaries differ (APT/RPT clinic-local, PAT/VIS/RX/BIL/AUD UTC): the same event can fall on different days near midnight.
- Restore does not verify the audit chain and ends the Admin session; restore not covered by E2E.

## 6. Root causes
| Problem | Root cause | Evidence |
|---------|-----------|----------|
| Cross-module edits | Report ports need registration inside each module | RPT.md |
| Day-boundary mismatch | No agreed project-wide day definition | RPT.md, INTEGRATION-1.md |
| Unpaged report | No volume test until PERF-1 | PERF-1 finding 5 |

## 7. Action items
| # | Action | Owner | Due sprint | Status |
|---|--------|-------|------------|--------|
| 1 | Decide one day-boundary rule (UTC vs clinic-local) | Architect | S8 | Open |
| 2 | Add audit-chain verification to restore (needs `VerifyChain` use) | Developer | S8 | Open |
| 3 | Label `unassigned` key in doctor revenue | Developer | S8 | Open |
| 4 | Update `reports/README.md` (queries now registered) and specs | BA / Developer | before Gate 8 | Open |

## 8. Process changes
Define data-volume expectations per list/report endpoint in the story (paging and caps from the start).

## 9. Risks
RISK-03 realised in part; RISK-15 (performance) added.

## 10. Backlog adjustments
Carry-over: `revenue?groupBy=doctor` cost, print-all for outstanding, restore audit verification. CHG entries: CHG-005, CHG-011.

## 11. Velocity and burndown update
Yes: delivered 23, accepted 0.

## 12. Human feedback and approvals
None. Gate 8 pending.
