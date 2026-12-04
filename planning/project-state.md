# PROJECT STATE (session-recovery file)

Project: Clinic Management System (CMS)
Last updated: 2026-12-04
Current stage: **Built, tested, deployable locally (one-click launcher); pending owner sign-off.** Independent AI review done (19 findings, none critical or high); no human approval has been given for any gate.
Overall state: OWNER_SIGNOFF_PENDING. Delivery is **built and tested, not yet accepted**. Gate 11 (GitHub push) was not requested or given by the owner; local commits exist and per `planning/owner-signoff-sheet.md` (DEC-12) the remote holds only the earlier ones.
Current sprint: S0 to S7 delivered (not accepted); S8 (release) NOT_STARTED.

## Session recovery
1. Read `specs/constitution.md` and `specs/guardrails.md`. 2. Read this file. 3. Read `planning/approval-log.md` (what is still undecided) and `planning/sprint-reports.md`. 4. Read relevant specs. 5. Resume from the last approved checkpoint (see approval log: only APR-001 and the APR-009 chat authorization exist). The owner's one-page checklist is `planning/owner-signoff-sheet.md`. Master prompt: `../MASTER-AI-TECHNICAL-PROMPT-CLINIC.md`.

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

## What exists (real results, 2026-12-04)
- All 10 modules (AUT, AUD, SET, PAT, APT, VIS, RX, BIL, INV, RPT) and the S0 kernel are built. 230 planned points: 228 Done (some with caveats) and 2 Partial (US-PAT-006); 0 accepted.
- Vitest: 103 files, 1,253 tests, all passed (`planning/demo-showcase/vitest-results.json`). Playwright (Chromium) on the final build: 246 tests, 245 passed, 0 failed, 1 conditional skip (TC-APT-016), 4.7 min (`testing/automation/test-results/junit.xml`, `planning/demo-showcase/verify-e2e3.txt`). tsc 0 errors; lint 0 errors, 98 warnings; dependency rules clean (522 modules). [FIX-3.md]
- Test cases: 303; last results 286 Passed, 8 Passed in part, 4 Covered by PERF-2, 3 Manual, 2 Not run, 0 Failed; 65 requirements, 65 stories (56 Passed, 9 In progress), 210 acceptance criteria; RTM check clean. [`deliverables/03-traceability/`, `testing/automation-coverage-map.md`] Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part.
- Defects: BUG-001..008. BUG-001..003 closed; BUG-004..006 verified 2026-12-04; BUG-007 and BUG-008 fixed 2026-12-04 (FIX-3); open critical/high: 0. [bug-log.md]
- Performance (PERF-2, 25 users, 2026-12-04): all budgets met except login p95 318 ms vs 300 ms (PBKDF2 by design, DEC-16); patient search p95 891 to 52 ms; mixed day p95 1,295 to 88 ms with 0.69 % errors (503 SERVER_BUSY during one event-loop stall, cause not found). **Not measured:** load above 25 users, 30-minute soak, 50,000-patient volume (10,030 patients used). [PERF-2.md]
- Showcase role and `demo` user for presentations (CHG-014, KI-23, `planning/demo-showcase/`): built; The flag is OFF by default in the application and in tests; the one-click demo launcher (`START-CLINIC-DEMO.bat`) turns it ON; running the application any other way (`start-clinic.bat`, `npm start`, the test suites) keeps it off. Hidden by id as well while off (R2-13). CHG-014 pending the owner.
- Deliverables 1 to 10 refreshed with these figures (`deliverables/`); dashboard regenerable with `npm run deliverables:dashboard`, RTM and results with `npm run deliverables:traceability`.

## NOT done
- Independent review of any sprint (including S0 T0-04); independent security review; OWASP ASVS checklist; security payload tests.
- Gate 8 per sprint, Gates 9, 10, 11; sprint demos.
- Clean-machine deployment verification (S8): a second clean machine and GitHub CLI check not done; `setup-clinic.bat` verified once on the dev machine at S0 (73 s).
- Load above 25 users after the fixes (spike, stress), the 30-minute soak and the 50,000-patient volume (PERF-2 covered 25 users only); a repeat of PERF-2 on a quiet machine for the 503 stall and the login miss.
- Spec updates owed (`product-backlog.md` section B3).
- DPAPI key wrapping (KI-17) not implemented; clinical data (ICD-10, vitals ranges, drug list) are SAMPLE placeholders; tax rate 0; break-glass disabled.

## Pending approvals and decisions
See `planning/approval-log.md` (all gates, plus the list of decisions awaiting the human). Nothing in this file counts as approval.

## Open clarification questions
CQ-018 to CQ-023 are open (see `specs/ba/clarification-questions.md`).

## Technical decisions
ADRs are "Proposed", pending Gate 3 (notably ADR-005 password hashing as PBKDF2-HMAC-SHA256 and ADR-010 HMAC audit chain; HTTPS on localhost off, OD-2).

## Known defects and issues
`bugs/bug-log.md` (BUG-001..008) and `bugs/known-issues-and-risks.md` (KI-01..KI-23, PERF-01..PERF-07; statuses after PERF-2 in `PERF-2.md`).

## Current risks
See `planning/risk-register.md` (RISK-01..RISK-21).

## Last completed milestone
2026-12-04: E2E-2 (gaps closed, 303 cases, 246 E2E tests), FIX-3 (BUG-007, BUG-008), PERF-2 (re-measurement at 25 users), showcase demo role (CHG-014), and the QA reporting refresh of all deliverables.

## Next recommended action
1. Owner works through `planning/owner-signoff-sheet.md` (decisions DEC-01..DEC-18 and gates 1 to 11) and tells the assistant "record my decisions"; nothing is approved until then.
2. Owner decides DEC-14 (master key: DPAPI or accept) and DEC-16 (login budget) with the PERF-2 evidence in hand.
3. Tester: quiet-machine repeat of PERF-2, stress/spike, 30-minute soak, 50,000-patient volume.
4. Spec owner: apply owed spec updates.
5. S8: clean-machine verification, demo, Gates 8 to 10, then (only after Gate 11) GitHub push.
