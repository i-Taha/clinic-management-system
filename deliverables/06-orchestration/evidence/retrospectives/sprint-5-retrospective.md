# Sprint 5 Retrospective (Pharmacy, audit integrity, backup)

Written by: Project Manager, 2026-11-15, from `module-reports/INV.md`, `AUT.md`, `AUD.md`, `SET.md`, `RX.md`, `E2E-1.md`. Status: DRAFT, Gate 8 not approved. S5 was not a time-boxed sprint (parallel module build, 2026-11-14).

## 1. Sprint summary
- Goal: dispensing, break-glass, audit verification and export, encrypted backup. Met at backend level; break-glass is disabled by default.
- Delivered (not accepted): US-INV-001..005, US-AUT-006, US-AUD-003, US-AUD-004, US-SET-001, 003, 006 (35 pts).

## 2. Planned vs completed
| Measure | Planned | Actual |
|---------|---------|--------|
| Story points | 35 | 35 delivered, 0 accepted |
| Stories | 12 | 12 delivered |
| Velocity (accepted points) | 35 | 0 |
| Carry-over points | 0 | 0 (break-glass UI and flows untested in E2E) |

## 3. Quality results
- INV 108 tests (coverage 98.5% statements); AUD and SET counted in S1; E2E inventory 12 passed, audit 7, settings 8.
- Defects: none logged.
- Security and compliance: audit chain verification tested incl. tampering; backup file has no SQLite header or canary names; CSV export neutralises formulas; break-glass off by default (CQ-018). Audit retention not implemented (append-only by design; needs a legal decision).
- Performance: not measured for dispensing (not in PERF-1 scenarios).

## 4. What went well
- FEFO dispensing, idempotent replay, rollback on RX callback failure, no oversell tested.
- Backup crypto tested for tamper and wrong passphrase.

## 5. What did not go well
- INV-004 was built against fakes because RX did not exist yet; real integration came later in the RX pass.
- A feature (break-glass) was built that nothing consumes and that is switched off.
- Backup restore (destructive) and break-glass could not be covered by Playwright on a shared instance.

## 6. Root causes
| Problem | Root cause | Evidence |
|---------|-----------|----------|
| Fake-based dispensing tests | Parallel build; RX not ready | INV.md |
| Break-glass without a definition | CQ-018 unanswered | AUT.md |
| Stock alert events from reads | No scheduler in the architecture | INV.md |

## 7. Action items
| # | Action | Owner | Due sprint | Status |
|---|--------|-------|------------|--------|
| 1 | Answer CQ-018; decide whether break-glass ships | Human | before Gate 8 | Open |
| 2 | Decide whether near-expiry blocks dispensing | Human | Gate 8 | Open |
| 3 | Destructive E2E for restore and tampered backup on a dedicated instance | Tester | S8 | Open |
| 4 | Retention and audit archival decision | Human / legal | before release | Open |

## 8. Process changes
Destructive scenarios get their own isolated project from the start (the `disruptive` Playwright project is the pattern).

## 9. Risks
RISK-05 (key/backup loss): restore proven by unit tests only; RISK-11 retention.

## 10. Backlog adjustments
Carry-over: break-glass decision and E2E, restore E2E, retention. CHG entries: none new.

## 11. Velocity and burndown update
Yes: delivered 35, accepted 0.

## 12. Human feedback and approvals
None. Gate 8 pending.
