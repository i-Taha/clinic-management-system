# APPROVAL LOG

Rules: records are written only from the human's actual decision. Never fabricate. Silence, demos and completed tasks are not approval. Notes on APR-017, APR-018, APR-019 and DEC-16 refreshed 2026-12-04 with the evidence now available (still PENDING, nothing approved). Earlier update 2026-11-15 by the Project Manager: **only APR-001 and the APR-009 chat authorization are real decisions; everything else below is PENDING.**

## Gates and approvals
| Approval ID | Stage / Gate | Deliverables reviewed | Decision | Feedback | Date | Pending actions |
|-------------|--------------|-----------------------|----------|----------|------|-----------------|
| APR-001 | Pre-Gate: master prompt | `MASTER-AI-TECHNICAL-PROMPT-CLINIC.md` | APPROVED (human chat: "Approve assumptions", "Approve, start planning") | State unknown; 3 doctors / 100 pts per day; local backup folder; targets and 10 modules approved as is | 2026-11-14 | None |
| APR-002 | Gate 1 | Constitution, guardrails | PENDING | | | Human review |
| APR-003 | Gate 2 | Requirements, user stories, acceptance criteria, NFRs | PENDING | | | Human review; implementation deviations CHG-012 |
| APR-004 | Gate 3 | Architecture, ADR-001..010, performance budget | PENDING | | | Human review |
| APR-005 | Gate 4 | Data model, ERD, SQL schema | PENDING | | | Human review; `password_history` (CHG-003) |
| APR-006 | Gate 5 | Security design, threat model, compliance matrix | PENDING | | | Human review |
| APR-007 | Gate 6 | Design system, wireframes | PENDING | | | Human review |
| APR-008 | Gate 7 | Sprint plan, backlog, risk register (incl. CHG-001) | PENDING | | | Human review |
| APR-009 | Implementation start | Human direct instruction in chat (2026-11-14): "go ahead and start working with coding, installation and everything" | AUTHORIZED BY HUMAN INSTRUCTION (not the literal phrase; Gates 2 to 7 not individually reviewed) | Human chose to proceed; spec changes go through change control. It did not approve any sprint, change, decision or release. | 2026-11-14 | Gates 1 to 7 open; GitHub push and cloud deployment need separate approval |
| APR-010 | Gate 8, Sprint 0 | Foundation | PENDING | | | Independent review (T0-04) not done |
| APR-011 | Gate 8, Sprint 1 | Security core | PENDING | | | Independent security review not done |
| APR-012 | Gate 8, Sprint 2 | Patients and scheduling | PENDING | | | PAT-006 partial |
| APR-013 | Gate 8, Sprint 3 | Clinical | PENDING | | | CQ-020, CQ-021 |
| APR-014 | Gate 8, Sprint 4 | Billing and safety | PENDING | | | CQ-019, void role |
| APR-015 | Gate 8, Sprint 5 | Pharmacy, audit, backup | PENDING | | | CQ-018, near-expiry |
| APR-016 | Gate 8, Sprint 6 | Reports, restore, toggles | PENDING | | | |
| APR-017 | Gate 8, Sprint 7 (hardening: INTEGRATION-1, E2E-1, PERF-1, FIX-1) | Test and fix passes | PENDING | | | Evidence now available (2026-12-04): Vitest 1,253 passed; Playwright 246 tests, 245 passed, 1 skipped; PERF-2 re-measured 25 users, all budgets met except login p95 318 ms vs 300 ms; BUG-004..006 verified, BUG-007/008 fixed. Not measured: above 25 users, 30-min soak, 50,000 patients. Still PENDING; no approval given |
| APR-018 | Gate 9 (QA results) | Test execution report TER-001 (stale after FIX-1), performance report | PENDING | | | Evidence now available (2026-12-04): TER-003 added to `testing/test-execution-report.md`; 303 cases with last results from real runs (286 Passed, 8 in part, 4 covered by PERF-2, 3 manual, 2 not run, 0 failed); security cases automated in E2E-2; `deliverables/07-test-execution/`. Still PENDING; no approval given. Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part. |
| APR-019 | Gate 10 (demo) | Final demo | NOT_STARTED | | | Demo materials ready (2026-12-04): one-click launcher, credentials file, demo script, showcase `demo` user (CHG-014 pending); `deliverables/10-final-demonstration/`. Demo not yet given to the owner; still NOT_STARTED |
| APR-020 | Gate 11 (GitHub push) | Pre-push checks, private repository | NOT_STARTED | | | **Nothing is pushed.** Needs explicit human approval |

## Decisions and confirmations awaiting the human (all PENDING; none decided)
| ID | Decision needed | Context / source | Current state of the build |
|----|-----------------|------------------|----------------------------|
| DEC-01 | Password hashing: PBKDF2-HMAC-SHA256 (>= 600,000 iterations, per-user salt) instead of plain "SHA-256" (KI-01, ADR-005) | Plain SHA-256 is weak; requirement text says SHA-256 | Implemented PBKDF2-HMAC-SHA256, 600,000 iterations (188 ms hash in S0; login 464 ms p95 in PERF-1) |
| DEC-02 | HMAC audit hash chain (ADR-010) | AUD module | Implemented HMAC chain with verification and export |
| DEC-03 | HTTPS on localhost off (security design OD-2) | Loopback only | Implemented off; `Secure` cookie flag added only when HTTPS is enabled |
| DEC-04 | ICD-10 source and subset (CQ-021); vitals plausibility ranges (CQ-020); max prescription duration | G-12 forbids invented clinical data | SAMPLE ICD-10 list (8 real codes unverified); vitals placeholders; max duration disabled |
| DEC-05 | Tax rate and basis (CQ-019) | BIL-003 | Tax rate 0 |
| DEC-06 | Break-glass scope (CQ-018) | AUT-006 | Built, DISABLED by default |
| DEC-07 | CQ-020 to CQ-023 (incl. CQ-022 PHI masking matrix; CQ-023 assumptions A14 to A34) | Clarification list | Defaults implemented as documented; all open |
| DEC-08 | Nurse access to note text | VIS report deviation 9 | Nurses can see note bodies in visit detail |
| DEC-09 | Should near-expiry batches block dispensing? | INV open question | Only expired stock is blocked |
| DEC-10 | Void rights: Admin only (BR-BIL-07) or Admin and BillingClerk (matrix) | BIL deviation 5 | Admin and BillingClerk |
| DEC-11 | NBomber licence use (free for personal and academic use, not for organizational use) | PERF-1; RISK-16; KI-09 | RESOLVED 2026-11-15 by the user in chat: educational, non-live project, so academic-use terms apply and no licence action is needed. A live clinic would need a paid subscription or JMeter only. |
| DEC-12 | GitHub push (Gate 11) and repository details | Release plan | Not requested; nothing pushed |
| DEC-13 | CHG-001 re-sequencing and CHG-002 to CHG-012 | `change-log.md` | All implemented, none approved |
| DEC-14 | DPAPI key wrapping vs file ACL plus BitLocker (KI-17) | Security design 7 | Not implemented; file with best-effort ACL |
| DEC-15 | Naming-rule interpretation (KI-20) | S0 | Narrowed rule in place |
| DEC-16 | Waive or keep the 300 ms login budget (PBKDF2), accept budget misses, or fund a hardening sprint | PERF-1 and FIX-1 | PERF-1 budgets missed; PERF-2 (2026-12-04, 25 users) re-measured after the fixes: all met except login p95 318 ms vs 300 ms (PBKDF2 600,000 iterations by design, KI-01; was 464 ms, difference is machine state). Recommendation unchanged: waive the login budget. Nothing above 25 users, no soak, no 50,000-patient volume measured. Still undecided |
| DEC-17 | AC-VIS-004-1 (signing completes visit?), no-show default, queue refresh 10 s vs 30 s, tax rounding mode | CHG-012 | Implemented as noted in the change log |
| DEC-18 | State for retention law (CQ-012); audit retention and archival | RISK-11 | Retention configurable; default 10 years; no purge |
