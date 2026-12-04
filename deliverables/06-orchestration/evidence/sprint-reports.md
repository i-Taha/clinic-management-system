# Sprint Reports

Owner: Project Manager. Written 2026-11-15 from the module reports, `testing/test-execution-report.md`, `bugs/bug-log.md` and `bugs/known-issues-and-risks.md`. Only figures found in those files are used; anything else is marked "not measured".

## Delivery status in one sentence
**Everything in the 230-point backlog has been built and tested locally, but nothing has been accepted.** No Gate 8 (sprint acceptance), Gate 9 (QA), Gate 10 (demo) or Gate 11 (GitHub push) approval exists in `approval-log.md`; no independent Reviewer report exists for any sprint; nothing is committed or pushed to GitHub; final deployment verification on a clean machine (planned S8) has not been done. Accepted velocity is therefore **0 points** (see `velocity-and-burndown.md`).

## How to read the sprint boundaries (important)
The plan (`sprint-plan.md`, CHG-001 proposed allocation) assumed seven one-week sequential sprints. What actually happened:
- **S0** was a single sequential session on 2026-11-14.
- **S1 to S6 were not run as separate time-boxed sprints.** Modules were built by parallel Developer agents working in the same folder, one agent per module (`module-build-brief.md`), all dated 2026-11-14 in their reports, followed by an integration pass, a Playwright E2E pass, a performance pass and a fix pass (2026-11-14 to 2026-11-15). No per-sprint start/end dates, per-sprint test runs, per-sprint demos or per-sprint reviews exist.
- This document therefore maps each delivered story to the sprint it was **planned** in (CHG-001 allocation, which is itself still unapproved) and reports what the module reports say about it. Per-sprint test counts are per-module counts from the module reports; they are not per-sprint snapshots. Where the plan and reality differ this is stated.
- Story status words: **Delivered** = developer reports Done with passing tests; **Partial** = developer reports a documented gap; **Accepted** = approved at Gate 8 (none).

Whole-project figures (latest runs):
| Check | Result | Source |
|-------|--------|--------|
| `npm test` (Vitest) | 97 files, 1,198 tests, all passed | FIX-1.md |
| `npm run test:ui` (Playwright, Chromium) | 211 tests: 210 passed, 1 skipped (conditional TC-APT-016, run on a Sunday), 0 failed, 5.5 min | FIX-1.md |
| `tsc --noEmit` | 0 errors | FIX-1.md |
| `npm run lint` | 0 errors, 83 warnings (style: max-lines-per-function, regex) | FIX-1.md |
| `npm run deps:check` | no violations (519 modules, 1,066 dependencies) | FIX-1.md |
| `npm audit` | 0 vulnerabilities at S0 only; not re-reported later | S0 report |
| Performance budgets | partly missed (see S7) | PERF-1.md |
| Independent review, security review, JMeter/NBomber sign-off, clean-machine verification | not done / not signed off | approval-log.md |

---

## Sprint 0: Foundation (planned 26 pts)
- Dates: 2026-11-14, single session. Duration: about 85 minutes against an estimate of 15 to 25 minutes (figure supplied by the project owner; not recorded in the repo files). Story points were never hours, but the overrun is an estimation signal.
- Goal: runnable skeleton, tooling, module loader with fault isolation, one-click launcher, UI shell, seed hook, CI file. **Met in substance.**
- Planned vs done: TS-001 to TS-006 (26 pts) all **delivered**, 0 accepted. Task T0-04 (independent review) not done. T0-14 partly (Java, JMeter, GitHub CLI, Playwright browsers not verified at the time). T0-09 partly (generator and runner only; modules seeded later).
- Tests: Vitest 79 passed / 0 failed in 12 files; coverage 75% statements, 77% lines; Playwright 0 (TS-007 belongs to S1). [S0 retrospective]
- Defects: BUG-001 (Low), BUG-002 (Medium), BUG-003 (Low) all closed; open critical/high 0. [bug-log.md]
- Measured: idle 55 MB, start 117 to 225 ms, UI 88 KB gzip, PBKDF2 600,000 iterations 188 ms, clean `setup-clinic.bat` 73 s. [S0 retrospective]
- Open: KI-17 (DPAPI key wrapping not implemented), KI-18 (10 lint warnings), KI-19 (no UI tests, now addressed by E2E-1), KI-20 (naming-rule interpretation needs human confirmation).
- Carry-over: T0-04 review (still never done); install verification (Java, JMeter, .NET were later used on the dev machine by PERF-1; GitHub CLI and a second clean machine: not verified).
- Gate 8: not approved. Retrospective: `retrospectives/sprint-0-retrospective.md`.

## Sprint 1: Security core (planned 37 pts)
Planned stories: TS-007, US-AUT-001..005, US-AUD-001, US-SET-005.
- Delivered: **all 37 pts.**
  - TS-007 (5): Playwright + POM + DataProvider framework delivered; at that time 6 passed, 9 skipped (`test.fixme`, login flows awaiting AUT). Fixmes were removed and passed later in E2E-1. [TS-007.md]
  - AUT-001..005 (19): Done. AUT module (six stories): 83 tests; service coverage 97.28% statements. [AUT.md]
  - AUD-001 (5): Done. AUD module (four stories): 50 tests; service coverage 98.4% statements. [AUD.md]
  - SET-005 (8): Done as encryption **status and plaintext scan**; the field-encryption primitives (FieldCipher, BlindIndex) came from the S0 kernel and each PHI module encrypts its own columns. SET module (all six SET stories built in one pass): 124 tests; service coverage 95.15%. [SET.md]
- Caveats:
  - UI for AUT, AUD and SET was type-checked and linted only, never rendered in a browser or axe-scanned during the sprint. No Playwright for AUT/AUD/SET stories until E2E-1 (the Definition of Done requires Playwright per story; not met in-sprint).
  - New table `password_history` (AUT migration 002) made the schema-sync test fail until the specs were updated; the reports do not record who updated `specs/database-schema.sql` (the full suite was green by the integration run). Spec drift: permission count 50 vs 51 vs 52, `auth.changeOwnPassword` added.
- Defects: none logged in `bug-log.md` for S1. Developer observations not logged as BUG entries: login rate limiter mounted inside AUT instead of the kernel (Low); `mustChangePassword` not handled by the shell (handled later in INTEGRATION-1); the production bundle cannot read the password blocklist file (packaging gap; blocklist has 5,662 entries vs 10,000 in the security design).
- Security review: none by an independent Security Expert or Reviewer.
- Gate 8: not approved. Retrospective: `retrospectives/sprint-1-retrospective.md`.

## Sprint 2: Patients and scheduling (planned 37 pts)
Planned stories: US-AUD-002, US-PAT-001..008, US-APT-001, US-APT-002.
- Delivered: 35 pts Done, **2 pts Partial**.
  - PAT-006 (2): **Partial**. Deactivate/reactivate done; the "future appointments block" (BR-PAT-05) depends on an injectable check that defaults to "no future appointments" until APT registers it (PAT report). The APT report says its `CreateModule` registers the check, confirmed only in a throw-away integration test that was deleted. The two reports differ on the final status.
  - Other PAT stories (22 pts) Done. PAT module: 109 tests; service coverage 98.16%. [PAT.md]
  - AUD-002 (3): Done; API tested, UI not browser-tested at the time. APT-001 (5), APT-002 (5): Done; APT module (six stories): 103 tests; service coverage 97.19%. [APT.md]
- Caveats: PAT-005 allergies are free text (no coded list). PHI masking matrix is the draft from the security design (CQ-022 open). Search performance was later measured as a budget miss (S7). UI not browser-tested in-sprint.
- Defects: none logged. Observations: 2 stale assertions in `src/app/tests/application.test.ts` failing because skeleton routes were replaced (green by the integration run; fix not documented); PAT `reason` columns hold encrypted text in plain-named columns.
- Gate 8: not approved. Retrospective: `retrospectives/sprint-2-retrospective.md`.

## Sprint 3: Clinical (planned 37 pts)
Planned stories: US-APT-003..006, US-VIS-001..006, US-RX-001.
- Delivered: **all 37 pts** (APT-003..006: 13, VIS-001..006: 19, RX-001: 5).
- VIS module: 108 tests; coverage 98.29% statements. RX module (RX-001..005): 131 tests; coverage 98.34% statements. [VIS.md, RX.md]
- Caveats: US-VIS-002 is Done **with a SAMPLE ICD-10 list** (CQ-021 open; 8 real codes unverified by a human); vitals limits are labelled placeholders (CQ-020 open); AC-VIS-004-1 not implemented as written (signing does not change visit or appointment status; needs product confirmation); nurses can see note text (not confirmed); any doctor may edit visit content; no-show default (start vs slot end) unresolved.
- Defects: none logged. UI not browser-tested in-sprint.
- Gate 8: not approved. Retrospective: `retrospectives/sprint-3-retrospective.md`.

## Sprint 4: Billing and clinical safety (planned 35 pts)
Planned stories: US-RX-002..005, US-BIL-001..007.
- Delivered: **all 35 pts** (RX-002..005: 11, BIL-001..007: 24).
- BIL module: 161 tests; services 98.65% statements. [BIL.md]
- Caveats: tax rate is 0 until CQ-019 is answered (tax calculation unit-tested only; never exercised in the UI); void permission follows the matrix (Admin and BillingClerk) while BR-BIL-07 says Admin only (flagged for the reviewer); rounding is half-up (component design says banker's); idempotency keys are in memory only (schema has no column); RX maximum duration check disabled until CQ-020; lab correction history is stored inside encrypted JSON (no history table); print endpoint returns JSON, not HTML. Card payments are SIMULATED and labelled.
- Defects: none logged. The RX developer found and fixed an own bug during build (`/prescriptions/check` name resolution) with a test; it is not in `bug-log.md`.
- Gate 8: not approved. Retrospective: `retrospectives/sprint-4-retrospective.md`.

## Sprint 5: Pharmacy, audit integrity, backup (planned 35 pts)
Planned stories: US-INV-001..005, US-AUT-006, US-AUD-003, US-AUD-004, US-SET-001, US-SET-003, US-SET-006.
- Delivered: **all 35 pts** (INV: 17, AUT-006: 3, AUD-003: 3, AUD-004: 2, SET-001: 3, SET-003: 5, SET-006: 2).
- INV module: 108 tests; coverage 98.5% statements. INV-004 was first tested against fakes; RX later added a test with the real INV module (`inv-integration.test.ts`). [INV.md, RX.md]
- Caveats: **AUT-006 break-glass is built but DISABLED by default** (CQ-018 open; nothing consumes the grant); SET-006 retention review has no data source beyond the VIS query registered during the RPT work and never deletes data; near-expiry batches do not block dispensing (human decision pending); stock alert events fire from reads (no scheduler); backup is encrypted and checksum-verified (unit-tested), E2E covers only create and verify.
- Defects: none logged.
- Gate 8: not approved. Retrospective: `retrospectives/sprint-5-retrospective.md`.

## Sprint 6: Reports, restore, module toggles (planned 23 pts)
Planned stories: US-RPT-001..005, US-SET-002, US-SET-004.
- Delivered: **all 23 pts** (RPT: 15, SET-002: 3, SET-004: 5).
- RPT module: 81 tests; services 96 to 100%. The original RPT report states revenue and outstanding were "verified with fake BIL queries only"; INTEGRATION-1 then registered the real RX (7 tests), BIL (13) and AUD (5) queries and the full suite passed 94 files / 1,184 tests / 0 failed. [RPT.md, INTEGRATION-1.md]
- Caveats: SET-004 restore has no schema-upgrade path and does not verify the audit chain after restore; restore ends the Admin session; restore is not exercised by Playwright. Dashboard p95 under 500 ms at 25 users was not load-tested by RPT; PERF-1 later measured the dashboard at 360 ms in an isolated scenario (pass). UTC vs clinic-local day boundaries differ across reports. Nurse has no dashboard (matrix).
- Defects: none logged. Observation: day boundary (Low).
- Gate 8: not approved. Retrospective: `retrospectives/sprint-6-retrospective.md`.

## Sprint 7: Hardening and performance (planned 0 new points), plus the hardening/fix pass
Planned: full regression, accessibility, JMeter and NBomber, security review, defect burn-down, documentation sync. Actually done: INTEGRATION-1, E2E-1, PERF-1 and FIX-1 (2026-11-14 to 2026-11-15). **Not done (no evidence in the files read): independent security review, OWASP ASVS checklist, security payload tests, 30-minute soak, large-volume test, documentation sync, compliance matrix finalisation.**

### INTEGRATION-1 (wiring pass)
- RX, BIL and AUD report queries registered (so dashboards and reports show real data), AUD integrity banner in the shell, role home route, print CSS, forced-password-change gate. Full suite then 94 files, 1,184 tests, 0 failed. Not verified in a real browser at that point. [INTEGRATION-1.md]

### E2E-1 (Playwright suite)
- 211 tests in 17 spec files; two consecutive final runs identical: 199 passed, 0 failed, 12 skipped (11 `test.fixme` for BUG-004/005/006 and 1 conditional TC-APT-016), 5.1 to 5.5 min. Axe WCAG 2.1 AA serious/critical: 0 on the pages scanned. No fixed sleeps. [E2E-1.md, TER-001]
- New defects: BUG-004 (Low), BUG-005 (Medium), BUG-006 (Low). No critical or high.
- Not covered (carried into `product-backlog.md`): break-glass UI, consents, schedule editing and time-off, deactivated-patient booking, no-show after slot end, status-machine edge cases, lockout expiry and server-side idle expiry, restore and tampered-backup flows, tax and discount settings, security payload suites, performance, keyboard-only registration, 200% zoom, contrast beyond axe, reduced motion, numeric report reconciliation, `window.print()`, browsers other than Chromium.

### PERF-1 (performance, JMeter 5.6.3 and NBomber 6.7.1)
- Environment: Intel i5-1035G1, 7.8 GB RAM, app and load tool on the same machine; data 10,030 patients and 20,015 appointments (about 20% of the 50,000-patient target). [PERF-1.md]
- Budgets: idle memory 87 to 89 MB pass; cold start mostly pass (one 9.94 s outlier of 5); error rate 0% at 25 users in isolated scenarios; booking, invoicing and most reports pass. **Fail: login p95 464 ms vs 300 (PBKDF2, by design); patient search p95 891 / 733 / 701 ms vs 500; front-desk appointment list p95 about 8 s; mixed day at 25 users p95 1,109 to 1,295 ms (JMeter) and 2.6 s (NBomber); memory 562 MB at 200 users. Not run: 30-minute soak (10 minutes only).** Breaking point: errors above 1% from about 85 users.
- Run quality: the first pass of most profiles overlapped with the E2E suite on the same machine and is contaminated (3 to 60% errors); those folders are kept as evidence only and the profiles were repeated on a quieter machine. Even the repeat was not fully controlled (antivirus, indexing).
- NBomber licence: free for personal and academic use, not for organizational use (clause 2.6 as read by the tester); human decision pending.

### FIX-1 (developer fix pass, 2026-11-15)
- Fixed and covered by tests: BUG-004, BUG-005 (route access by most specific nav item), BUG-006; PERF-01 appointments paging (592 ms to 66 ms single-user on the test DB); PERF-02 patient search partly (55 to 41 ms single-user, about 25%); PERF-05 `OverloadGuard` (503 `SERVER_BUSY`, local check only); PERF-06 outstanding report paging (partly).
- After: Vitest 97 files, 1,198 passed; Playwright 211: 210 passed, 1 skipped. Tester verification of the three bug fixes is still marked pending in `bug-log.md`.
- **Not re-measured under load:** 25-user p95 for patient search, the mixed workload and the stress profile (the effect of `OverloadGuard` on the 24 to 38% errors is unproven). Remaining: PERF-03, PERF-07, `revenue?groupBy=doctor`, print view prints only the current page, specs owed (`/reports/outstanding` paging, `SERVER_BUSY`). PERF-04 is accepted.
- Gate 8: not approved. Retrospective: `retrospectives/sprint-7-retrospective.md`.

## Sprint 8: Release (planned 0 new points)
**Not started.** Clean-machine setup verification, final demo, handover documents check, final report and GitHub push (Gate 11) are outstanding.
