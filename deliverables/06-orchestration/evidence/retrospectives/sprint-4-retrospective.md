# Sprint 4 Retrospective (Billing and clinical safety)

Written by: Project Manager, 2026-11-15, from `module-reports/BIL.md`, `RX.md`, `E2E-1.md`. Status: DRAFT, Gate 8 not approved. S4 was not a time-boxed sprint (parallel module build, 2026-11-14).

## 1. Sprint summary
- Goal: safe prescriptions and billing. Met at API level; E2E later passed billing 14 tests and prescriptions plus labs 10 tests.
- Delivered (not accepted): US-RX-002..005, US-BIL-001..007 (35 pts).

## 2. Planned vs completed
| Measure | Planned | Actual |
|---------|---------|--------|
| Story points | 35 | 35 delivered, 0 accepted |
| Stories | 11 | 11 delivered |
| Velocity (accepted points) | 35 | 0 |
| Carry-over points | 0 | 0 |

## 3. Quality results
- BIL 161 tests (services 98.65% statements); RX counted in S3.
- Defects: none logged in-sprint. RX self-found bug fixed with a test (not in `bug-log.md`). PAN guard bug found and fixed during build (BIL.md).
- Security and compliance: no card data stored; PAN/Luhn rejected; refund requires different approver (SEPARATION_OF_DUTIES). Void role differs between matrix and BR-BIL-07.
- Performance: PERF-1 invoice create/issue/pay p95 24 / 30 / 37 ms (pass).

## 4. What went well
- Money handled in integer cents with boundary tests; tax snapshot per invoice.
- Simulated payments clearly labelled.

## 5. What did not go well
- Tax is 0 (CQ-019 unanswered), so tax lines never ran in the UI or E2E.
- Idempotency keys are in memory because the schema has no column; the UI cannot send custom headers.
- An invoice editor race (two quick "Add service" clicks overwrite the first line, KI-22) was only found during E2E development.

## 6. Root causes
| Problem | Root cause | Evidence |
|---------|-----------|----------|
| In-memory idempotency | Schema off-limits to the developer, change needs migration plus spec update | BIL.md |
| Editor race | Each save is built from the last loaded invoice | E2E-1.md, KI-22 |
| Spec drift: rounding, void role | Component design vs business rules disagree | BIL.md key decisions |

## 7. Action items
| # | Action | Owner | Due sprint | Status |
|---|--------|-------|------------|--------|
| 1 | Answer CQ-019 tax rate and basis | Human | before Gate 8 | Open |
| 2 | Decide who may void (Admin only vs Admin and BillingClerk) | Human | Gate 8 | Open |
| 3 | Disable "Add service" while saving (KI-22) | Developer | S8 | Open |
| 4 | Add `payments.idempotency_key` column or accept restart limit | Architect / Human | S8 | Open |
| 5 | E2E for tax, rounding and discount limits | Tester | S8 | Open |

## 8. Process changes
Money rules are confirmed with the human before build; any rule with two conflicting sources goes to the CQ list on day one.

## 9. Risks
RISK-20 spec drift; RISK-06 for clinical text unchanged.

## 10. Backlog adjustments
Carry-over: tax E2E, void role decision, KI-22. CHG entries: CHG-009.

## 11. Velocity and burndown update
Yes: delivered 35, accepted 0.

## 12. Human feedback and approvals
None. Gate 8 pending.
