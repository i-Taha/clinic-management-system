# Sprint 2 Retrospective (Patients and scheduling)

Written by: Project Manager, 2026-11-15, from `module-reports/PAT.md`, `APT.md`, `AUD.md`. Status: DRAFT, Gate 8 not approved. S2 was not a time-boxed sprint (parallel module build, 2026-11-14).

## 1. Sprint summary
- Goal: register, find and protect patients; book appointments. Met at API level; UI compile-checked only.
- Delivered (not accepted): US-AUD-002, US-PAT-001..005, 007, 008, US-APT-001, 002 (35 pts). Partial: US-PAT-006 (2 pts).

## 2. Planned vs completed
| Measure | Planned | Actual |
|---------|---------|--------|
| Story points | 37 | 35 done + 2 partial; 0 accepted |
| Stories | 11 | 10 done, 1 partial |
| Velocity (accepted points) | 37 | 0 |
| Carry-over points | 0 | 2 (PAT-006 wiring) |

## 3. Quality results
- PAT 109 tests (service coverage 98.16%); APT 103 tests (97.19%); AUD viewer tests included in AUD's 50.
- Defects: none logged. Observation: 2 stale kernel test assertions; PAT read audit rows per call are noisy (APT lists write N `patient.read` rows).
- Security: PHI encrypted at rest with tests; masking per role tested; no independent review. Masking matrix (CQ-022) unconfirmed.
- Performance: later PERF-1 patient search p95 891 / 733 / 701 ms (budget 500) at 25 users; fixed partly in FIX-1 (not re-measured under load).

## 4. What went well
- Contract tests on public interfaces and cross-module wiring through `index.ts` held up when modules were built in parallel.
- Concurrency rule tests (two simultaneous bookings: one 201, one 409) and encrypted-at-rest tests for PHI.

## 5. What did not go well
- PAT-006 depends on a function owned by APT; the two reports disagree on whether it is wired.
- Search design (encrypt everything, decrypt every match) was only exposed by load testing at the end.
- Parallel agents: test failures appeared and disappeared while other agents edited neighbouring modules.

## 6. Root causes
| Problem | Root cause | Evidence |
|---------|-----------|----------|
| Search budget miss | Encrypted names force per-row decryption (KI-08 anticipated this) | PERF-1 finding 3, FIX-1 PERF-02 |
| Partial PAT-006 | Cross-module dependency without an integration test in the sprint | PAT.md vs APT.md |
| Spec/implementation drift | phone required vs optional, duplicate rule adds phone, "no known allergies" stored as reserved text | PAT.md deviations |

## 7. Action items
| # | Action | Owner | Due sprint | Status |
|---|--------|-------|------------|--------|
| 1 | Add a permanent integration test for PAT-006 plus APT check wiring | Tester | S8 | Open |
| 2 | Confirm CQ-022 masking matrix | Human | Gate 5 | Open |
| 3 | Re-measure patient search p95 at 25 users | Tester | S8 | Open (PERF-02) |
| 4 | Update specs for phone required and duplicate rule | BA | before Gate 8 | Open |

## 8. Process changes
Any story that depends on another module's registration gets an integration test in the same sprint, not just fakes.

## 9. Risks
RISK-03 (performance) realised for search; RISK-20 spec drift.

## 10. Backlog adjustments
Carry-over: PAT-006 wiring verification (2 pts), patient search load re-measure. CHG entries: CHG-009 (additive endpoints/params).

## 11. Velocity and burndown update
Yes: delivered 35 (+2 partial), accepted 0.

## 12. Human feedback and approvals
None. Gate 8 pending.
