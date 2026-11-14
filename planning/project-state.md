# PROJECT STATE (session-recovery file)

Project: Clinic Management System (CMS)
Last updated: 2026-11-15
Current stage: **Implementation and testing complete locally; pending independent review, final deployment verification and the human's approvals.**
Overall state: REVIEW_PENDING. Delivery is **built and tested, not yet accepted**. **Nothing is committed or pushed to GitHub** (Gate 11 not requested or given).
Current sprint: S0 to S7 delivered (not accepted); S8 (release) NOT_STARTED.

## Session recovery
1. Read `specs/constitution.md` and `specs/guardrails.md`. 2. Read this file. 3. Read `planning/approval-log.md` (what is still undecided) and `planning/sprint-reports.md`. 4. Read relevant specs. 5. Resume from the last approved checkpoint (see approval log: only APR-001 and the APR-009 chat authorization exist). Master prompt: `../MASTER-AI-TECHNICAL-PROMPT-CLINIC.md`.

## Gate status
| Gate | Deliverable | State |
|------|-------------|-------|
| 1 | Constitution, guardrails | APPROVAL_PENDING |
| 2 | Requirements, stories, acceptance criteria | APPROVAL_PENDING |
| 3 | Architecture, ADRs, performance budget | APPROVAL_PENDING |
| 4 | Data model, ERD | APPROVAL_PENDING |
| 5 | Security design, threat model, compliance matrix | APPROVAL_PENDING |
| 6 | UX design (design system + wireframes) | APPROVAL_PENDING |
| 7 | Sprint plan (incl. CHG-001) | APPROVAL_PENDING |
| (impl.) | "I approve start of implementation" | Not given as the literal phrase; chat instruction recorded as APR-009 |
| 8 | Sprint deliverables S0 to S7 | NOT_APPROVED (all pending) |
| 9 | QA / test results | NOT_APPROVED (pending) |
| 10 | Demo | NOT_STARTED (no demo given beyond the S0 login page check) |
| 11 | GitHub push | NOT_STARTED |

## What exists (real results, 2026-11-15)
- All 10 modules (AUT, AUD, SET, PAT, APT, VIS, RX, BIL, INV, RPT) and the S0 kernel are built. 230 planned points: 228 Done (some with caveats) and 2 Partial (US-PAT-006); 0 accepted.
- Vitest: 97 files, 1,198 tests, all passed. Playwright (Chromium): 211 tests, 210 passed, 1 conditional skip, 0 failed. tsc 0 errors; lint 0 errors, 83 warnings; dependency rules clean (519 modules). [FIX-1.md]
- Defects: BUG-001..003 closed (S0); BUG-004..006 fixed 2026-11-15, Tester verification pending; open critical/high: 0. [bug-log.md]
- Performance (PERF-1): partly outside budget (login p95 464 ms vs 300, patient search p95 up to 891 ms vs 500, mixed 25-user day p95 1.1 to 2.6 s, memory 562 MB at 200 users, no overload shedding before FIX-1); fixes in FIX-1 improved single-user timings but **load profiles were not re-run**. 30-minute soak and 50,000-patient volume not run.

## NOT done
- Independent review of any sprint (including S0 T0-04); independent security review; OWASP ASVS checklist; security payload tests.
- Gate 8 per sprint, Gates 9, 10, 11; sprint demos.
- Clean-machine deployment verification (S8): a second clean machine and GitHub CLI check not done; `setup-clinic.bat` verified once on the dev machine at S0 (73 s).
- Performance re-measurement after FIX-1; E2E areas listed in `product-backlog.md` section B2.
- Spec updates owed (`product-backlog.md` section B3).
- DPAPI key wrapping (KI-17) not implemented; clinical data (ICD-10, vitals ranges, drug list) are SAMPLE placeholders; tax rate 0; break-glass disabled.

## Pending approvals and decisions
See `planning/approval-log.md` (all gates, plus the list of decisions awaiting the human). Nothing in this file counts as approval.

## Open clarification questions
CQ-018 to CQ-023 are open (see `specs/ba/clarification-questions.md`).

## Technical decisions
ADRs are "Proposed", pending Gate 3 (notably ADR-005 password hashing as PBKDF2-HMAC-SHA256 and ADR-010 HMAC audit chain; HTTPS on localhost off, OD-2).

## Known defects and issues
`bugs/bug-log.md` (BUG-001..006) and `bugs/known-issues-and-risks.md` (KI-01..KI-22, PERF-01..PERF-07).

## Current risks
See `planning/risk-register.md` (RISK-01..RISK-21).

## Last completed milestone
Hardening pass FIX-1 (2026-11-15): three bugs fixed, appointments and outstanding-report paging, partial patient-search optimization, overload guard.

## Next recommended action
1. Human reviews the decisions list in `approval-log.md` (hashing, audit chain, HTTPS, clinical sources, tax, break-glass, masking, nurse note access, near-expiry, void role, NBomber licence).
2. Independent Reviewer and Security Expert review (none exists).
3. Tester: re-run load profiles on an idle machine, soak, verify BUG-004..006, refresh TER-001.
4. Spec owner: apply owed spec updates.
5. S8: clean-machine verification, demo, Gates 8 to 10, then (only after Gate 11) GitHub push.
