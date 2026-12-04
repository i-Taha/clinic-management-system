# Sprint 1 Retrospective (Security core)

Written by: Project Manager, 2026-11-15, from `module-reports/AUT.md`, `AUD.md`, `SET.md`, `TS-007.md`. Status: DRAFT, Gate 8 not approved. Note: S1 was not run as a time-boxed sprint; its stories were built by parallel module agents on 2026-11-14 (see `sprint-reports.md`).

## 1. Sprint summary
- Goal: secure audited login with roles, PHI encryption base, Playwright base. Met at backend level; UI not browser-verified in-sprint. Partly met for the test-framework goal (6 Playwright tests passed, 9 skipped awaiting AUT).
- Delivered (not accepted): TS-007, US-AUT-001..005, US-AUD-001, US-SET-005 (37 pts). Carried over: none as stories.

## 2. Planned vs completed
| Measure | Planned | Actual |
|---------|---------|--------|
| Story points | 37 | 37 delivered, 0 accepted |
| Stories | 8 | 8 delivered |
| Velocity (accepted points) | 37 | 0 (no Gate 8) |
| Carry-over points | 0 | 0 stories; UI/Playwright verification carried to E2E-1 |

## 3. Quality results
- AUT 83 tests (service coverage 97.28% statements); AUD 50 tests (98.4%); SET 124 tests (95.15%); Playwright 6 passed / 9 skipped (TS-007).
- Defects opened/fixed/open: none logged in `bug-log.md`. Unlogged developer observations: rate limiter mounted in AUT, shell ignores `mustChangePassword`, blocklist file not in production bundle, `password_history` migration breaking the schema-sync test.
- Security and compliance: no independent review. PBKDF2-HMAC-SHA256 used instead of the literal "SHA-256" requirement (human decision pending, KI-01). DPAPI not implemented (KI-17). Blocklist 5,662 entries vs 10,000 in the design.
- Performance: not measured in-sprint (login p95 464 ms later in PERF-1).

## 4. What went well
- Backend rules are heavily tested (RBAC matrix per route per role, lockout, last-admin rule, audit chain tamper tests).
- Fail-closed audit (rollback when audit write fails) is tested.

## 5. What did not go well
- Agents were told not to edit specs or the kernel, so the new table and permission could only be reported; the schema-sync test went red and the UI shell gaps stayed open until the integration pass.
- Definition of Done not met in-sprint: no Playwright for AUT/AUD/SET stories, UI never opened in a browser.
- No independent review or security review even though S1 is the security core.

## 6. Root causes
| Problem | Root cause | Evidence |
|---------|-----------|----------|
| Red schema-sync test | Module needed a table; specs owned by another role and off-limits to the developer | AUT.md "Needs from others"; INV.md defects |
| UI unverified | No React/jsdom test setup, Playwright base only ready at the end of the sprint | TS-007.md, AUT.md |
| Spec drift (50/51/52 permissions) | Spec text and table disagree; no BA update loop during build | AUT.md deviations |

## 7. Action items
| # | Action | Owner | Due sprint | Status |
|---|--------|-------|------------|--------|
| 1 | Update specs for `password_history`, `auth.changeOwnPassword`, permission count | BA / Architect | before Gate 8 | Open (not evidenced as done) |
| 2 | Decide PBKDF2-SHA256 vs plain SHA-256 (KI-01, ADR-005) | Human | Gate 3/5 | Open |
| 3 | Decide DPAPI wrapping vs file ACL (KI-17) | Security Expert / Human | before release | Open |
| 4 | Independent security review of AUT/AUD/SET | Reviewer / Security Expert | before Gate 8 | Open |
| 5 | Ship blocklist file in production bundle or enlarge to 10,000 | Developer | S8 | Open |

## 8. Process changes
Run the Playwright base before declaring auth stories done; give spec edits a named owner with a same-day turnaround when a developer reports a needed change.

## 9. Risks
RISK-17 (independent review gap), RISK-18 (key at rest), RISK-20 (spec drift): see `risk-register.md`.

## 10. Backlog adjustments
Carry-over: UI/Playwright verification (done in E2E-1 for most flows), break-glass and lockout-expiry E2E (not covered). No re-prioritisation. Estimate changes: none recorded. CHG entries: CHG-003.

## 11. Velocity and burndown update
Updated in `velocity-and-burndown.md`: yes (delivered 37, accepted 0).

## 12. Human feedback and approvals
None recorded. Gate 8 pending.
