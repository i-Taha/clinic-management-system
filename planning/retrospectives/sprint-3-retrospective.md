# Sprint 3 Retrospective (Clinical)

Written by: Project Manager, 2026-11-15, from `module-reports/APT.md`, `VIS.md`, `RX.md`. Status: DRAFT, Gate 8 not approved. S3 was not a time-boxed sprint (parallel module build, 2026-11-14).

## 1. Sprint summary
- Goal: complete a clinical visit with signed notes and a prescription. Met at API level; UI compile-checked only until E2E-1 (visits 21 tests passed, prescriptions plus labs 10, appointments 12).
- Delivered (not accepted): US-APT-003..006, US-VIS-001..006, US-RX-001 (37 pts).

## 2. Planned vs completed
| Measure | Planned | Actual |
|---------|---------|--------|
| Story points | 37 | 37 delivered, 0 accepted |
| Stories | 11 | 11 delivered (VIS-002 on a SAMPLE ICD-10 list) |
| Velocity (accepted points) | 37 | 0 |
| Carry-over points | 0 | 0 |

## 3. Quality results
- VIS 108 tests (coverage 98.29% statements); RX 131 tests (98.34%); APT counted in S2.
- Defects: none logged in-sprint; BUG-006 (Low) found later by E2E-1 and fixed in FIX-1.
- Security and compliance: signed notes have HMAC plus DB triggers against UPDATE/DELETE; addenda tested; note text visible to nurses (decision pending); clinical content is SAMPLE only (G-12), CQ-020 and CQ-021 open.
- Performance: not measured in-sprint; visits and prescriptions flows are not in the PERF-1 scenarios.

## 4. What went well
- Immutability of signed notes tested at service and database level.
- Allergy and duplicate warnings fail closed when the dependency is unavailable (503).

## 5. What did not go well
- Several acceptance criteria could not be implemented as written (AC-VIS-004-1 signing does not complete the visit; no-show timing; cancel cut-off pending BA).
- Clinical reference data cannot be finalised by the team (ICD-10 subset, vitals ranges, max duration): features shipped as placeholders.
- UI for all three modules was never rendered during the sprint.

## 6. Root causes
| Problem | Root cause | Evidence |
|---------|-----------|----------|
| AC wording not met | Schema only has open/completed and spec rules conflict | VIS.md AC deviation |
| Placeholder clinical data | CQ-020, CQ-021 unanswered; guardrail G-12 forbids inventing | VIS.md, RX.md |
| Spec/implementation drift | no-show start vs slot end, queue refresh 10 s vs 30 s | APT.md deviations |

## 7. Action items
| # | Action | Owner | Due sprint | Status |
|---|--------|-------|------------|--------|
| 1 | Answer CQ-020 and CQ-021 (sources and approval) | Human / clinician | before Gate 8 | Open |
| 2 | Decide AC-VIS-004-1 (does signing complete the visit) and nurse access to note text | Human | Gate 8 | Open |
| 3 | E2E for schedule editing, time-off, no-show, status machine, deactivated-patient booking | Tester | S8 | Open |
| 4 | Update specs for additive endpoints and JSON print response | BA | before Gate 8 | Open |

## 8. Process changes
Ask open clinical questions at planning time with a "placeholder until answered" rule recorded per story.

## 9. Risks
RISK-06 (invented clinical data) mitigated by SAMPLE labels, still open; RISK-20.

## 10. Backlog adjustments
Carry-over: E2E gaps listed above; open CQs. CHG entries: CHG-009.

## 11. Velocity and burndown update
Yes: delivered 37, accepted 0.

## 12. Human feedback and approvals
None. Gate 8 pending.
