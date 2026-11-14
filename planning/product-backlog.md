# Product Backlog

Version 0.2 (updated 2026-11-15 after implementation and testing) · Owner: Project Manager · Source of IDs: `specs/ba/id-registry.md`

> **Current delivery state: built and tested locally, not yet accepted.** All 230 points are delivered per the developer reports (228 Done, 2 Partial) but **no story has been accepted at Gate 8**, no independent review has been done and nothing is pushed to GitHub. The "Status" column in the tables further down is the original **planning-time readiness** and is superseded by the delivery status table in section A. Implementation was authorised by the human's chat instruction (APR-009); Gates 1 to 7 are still formally open.

Original status key: **Ready** = met Definition of Ready; **Not Ready** = waited for approved acceptance criteria (Gate 2) or a dependency decision.

## A. Delivery status per story (2026-11-15)
Status words: **Delivered** = developer reports Done with passing tests (not accepted); **Delivered (caveat)** = Done with a documented limitation; **Partial**. Sprint = CHG-001 planned sprint (unapproved). Sources: module reports in `planning/module-reports/`; E2E column = covered by the Playwright suite E2E-1 (211 tests; see `testing/test-execution-report.md`) per `E2E-1.md` area counts, not per-story proof.

| Story | Pts | Sprint | Delivery status | Caveat / open item |
|-------|-----|--------|-----------------|--------------------|
| TS-001..TS-006 | 26 | S0 | Delivered (Gate 8 pending) | T0-04 independent review not done; KI-17, KI-18, KI-20 open |
| TS-007 | 5 | S1 | Delivered | Framework done; `scan:hardcoded` static scan and `src/api` seeding fixtures not in TS-007 (the `src/api` helper arrived in E2E-1; scan not reported) |
| US-AUT-001 | 3 | S1 | Delivered | E2E covered (auth 8 passed) |
| US-AUT-002 | 5 | S1 | Delivered | BUG-005 fixed in FIX-1, Tester verification pending; permission count 50/51/52 in specs |
| US-AUT-003 | 5 | S1 | Delivered | E2E users 5 passed |
| US-AUT-004 | 3 | S1 | Delivered (caveat) | blocklist 5,662 entries vs 10,000 in design; file not in production bundle |
| US-AUT-005 | 3 | S1 | Delivered (caveat) | client idle logout E2E tested (fake clock); lockout expiry and server idle expiry not E2E-tested |
| US-AUT-006 | 3 | S5 | Delivered (caveat) | built but DISABLED by default (CQ-018 open); no E2E |
| US-AUD-001 | 5 | S1 | Delivered | |
| US-AUD-002 | 3 | S2 | Delivered | E2E audit 7 passed |
| US-AUD-003 | 3 | S5 | Delivered | restore does not run chain verification (SET-004) |
| US-AUD-004 | 2 | S5 | Delivered | |
| US-PAT-001..005, 007, 008 | 22 | S2 | Delivered | PAT-005 free text only; CQ-022 masking matrix unconfirmed; E2E patients 20 passed |
| US-PAT-006 | 2 | S2 | **Partial** | BR-PAT-05 future-appointment check wiring: PAT report says default no-op, APT report says registered; no permanent integration test |
| US-APT-001, 002 | 10 | S2 | Delivered | schedule editing, time-off not E2E-tested |
| US-APT-003..006 | 13 | S3 | Delivered (caveat) | no-show timing default unresolved; cancel cut-off pending BA; queue refresh 10 s vs 30 s in spec; status-machine edge cases and deactivated-patient booking not E2E-tested |
| US-VIS-001, 003, 005, 006 | 13 | S3 | Delivered | vitals limits placeholders (CQ-020) |
| US-VIS-002 | 3 | S3 | Delivered (caveat) | SAMPLE ICD-10 list, CQ-021 open, 8 real codes unverified |
| US-VIS-004 | 3 | S3 | Delivered (caveat) | AC-VIS-004-1 not implemented as written (signing does not complete the visit); BUG-006 fixed |
| US-RX-001 | 5 | S3 | Delivered | max duration setting disabled until CQ-020 |
| US-RX-002..005 | 11 | S4 | Delivered | lab correction history in encrypted JSON; print returns JSON |
| US-BIL-001, 002, 004, 005, 007 | 18 | S4 | Delivered | idempotency keys in memory; E2E billing 14 passed |
| US-BIL-003 | 3 | S4 | Delivered (caveat) | tax rate 0 (CQ-019 open); tax not exercised in UI/E2E |
| US-BIL-006 | 3 | S4 | Delivered (caveat) | void permission: Admin+Clerk (matrix) vs Admin only (BR-BIL-07) |
| US-INV-001..003, 005 | 12 | S5 | Delivered | |
| US-INV-004 | 5 | S5 | Delivered (caveat) | near-expiry batches do not block dispensing (human decision); first tested with fakes, later with real INV in RX tests |
| US-RPT-001, 002, 004, 005 | 12 | S6 | Delivered | print view prints only the current page for paged reports; day-boundary mismatch UTC vs local |
| US-RPT-003 | 3 | S6 | Delivered (caveat) | `revenue?groupBy=doctor` slow (PERF-06); `unassigned` key unlabelled; real BIL queries added in INTEGRATION-1 |
| US-SET-001, 003, 006 | 10 | S5 | Delivered | retention never deletes; E2E settings 8 passed (tax/discount settings not E2E-tested) |
| US-SET-002 | 3 | S6 | Delivered | E2E module disable 1 passed |
| US-SET-004 | 5 | S6 | Delivered (caveat) | no schema-upgrade path, no audit-chain check, ends Admin session; not E2E-tested |
| US-SET-005 | 8 | S1 | Delivered | status and plaintext scan; encryption primitives in S0 kernel |

Total 230 pts planned; 228 Done (some with caveats) and 2 Partial. **Accepted: 0.**

## B. Carry-over and technical backlog items (open as of 2026-11-15)
Not story points; no estimates exist yet ("not estimated").

### B1. Performance (PERF-1 and FIX-1)
| ID | Item | Status |
|----|------|--------|
| PERF-LOGIN | Login p95 464 ms vs 300 ms budget (PBKDF2 600,000 by design, 320 ms CPU per login) | Open; accepted risk (PERF-04); decision needed: waive the 300 ms budget for login or change design (do not lower iterations) |
| PERF-02 | Patient search p95 891/733/701 ms vs 500 ms at 25 users | Partly fixed (single-user 55 to 41 ms); 25-user p95 **not re-measured** |
| PERF-03 | Mixed 25-user day p95 1.1 to 1.3 s (JMeter), 2.6 s (NBomber) vs 300/500 ms; ceiling 20 to 25 req/s on one Node thread | Open; **not re-measured after FIX-1**; option: worker threads for heavy reads (Architect decision) |
| PERF-04 | Login burst CPU effect | Accepted |
| PERF-05 | Overload shedding (`OverloadGuard`) | Fixed and tested locally only; stress profile (200 users) **not re-run**, effect on 24 to 38% errors unproven |
| PERF-06 | `revenue?groupBy=doctor` cost; print view prints only the current page of paged `/reports/outstanding` | Open (outstanding paging fixed) |
| PERF-07 | 30-minute soak and 50,000-patient / 500,000-line volume not run (10-minute soak, 10k patients); working set 350 to 480 MB under load, 562 MB at 200 users | Open |
| PERF-RERUN | Repeat all load profiles on an idle machine with machine state recorded | Open |

### B2. Test gaps (E2E-1 "not covered")
Break-glass UI and review; consents; schedule editing, time-off and exceptions; deactivated-patient booking; no-show after slot end; status-machine edge cases; lockout expiry (15 min) and server idle expiry; backup restore, tampered, truncated and wrong-key restore; invalid backup folder; tax rate, rounding, discount limits and other global settings; security payload suites (SQLi, XSS, CSV formula injection); keyboard-only registration flow; 200% zoom; contrast beyond axe; reduced motion; numeric reconciliation of reports to seed data; `window.print()` output; browsers other than Chromium; TC-APT-016 (conditional, weekday only); mapping of some catalogue TCs only "in part". Also: SEC / ISO / DEP / PRF categories "not executed" in TER-001, `scan:hardcoded` static scan, BUG-004/005/006 Tester verification, TER-001 refresh after FIX-1.

### B3. Specification updates owed (spec files are not edited by the PM)
- `specs/api-specification.md`: `GET /reports/outstanding` paging (`page`, `pageSize`, `sections[0].paging`); `SERVER_BUSY` 503 error code and `Retry-After`; `/appointments` paging was already updated in FIX-1.
- `database-schema.sql`, `erd.mmd`, `data-model.md`: `password_history` table (AUT migration 002); permission `auth.changeOwnPassword`; permission count 50 vs 51 vs 52; plain-named columns holding encrypted text (`patient_change_history.reason`, `patients.deactivation_reason`); `lab_result_history` or an ADR accepting encrypted-JSON history; `payments.idempotency_key` column.
- Additive endpoints/params not in the API spec: `GET /patients/privacy-notice`, `GET /visits`, `POST /visits/:id/diagnoses/:did/primary`, `GET /prescriptions/drugs`, `GET /lab-orders/tests`, `POST /prescriptions/check` with `visitId`, JSON print response, `GET /dashboard/widgets/:widgetId`, `GET /reports`, `POST /reports/:name/print`, `GET /audit/integrity-status`, `GET /inventory/items/:id`, `GET /dispensations/worklist`, `PUT /modules/:code` shape.
- Business-rule or acceptance-criterion deviations needing confirmation (CHG-012): AC-VIS-004-1, BR-APT-07 start vs slot end, A33 30 s vs 10 s refresh, near-expiry setting 60 vs 30 days, half-up vs banker's rounding, BR-BIL-07 void, phone required on patient create, duplicate rule includes phone, temperature range 30 to 43 vs DB 25 to 45, TC-PAT-024/026 not implemented, `backup.retainCount` not implemented, SET restore without audit verification.
- `reports/README.md` section "Queries RX/BIL must register" should be marked done.

### B4. Open clarification questions and decisions (human)
CQ-018 break-glass scope; CQ-019 tax rate and basis; CQ-020 vitals limits and max prescription duration; CQ-021 ICD-10 list and subset; CQ-022 PHI masking matrix; CQ-023 assumptions A14 to A34; state for retention (CQ-012 / RISK-11); ADR-005 password hashing, ADR-010 audit chain, HTTPS on localhost (OD-2), KI-17 DPAPI, KI-20 naming rule, nurse access to note text, near-expiry blocking, void role, NBomber licence use. Full list with status in `approval-log.md`.

### B5. Other carry-over
KI-18 (lint warnings, now 83 style warnings project-wide), KI-21 (3-session cap, test design), KI-22 (invoice editor double-click race), PAT-006 integration test, restore audit-chain check, audit retention or archival, Windows clean-machine verification (second machine), GitHub CLI check, independent review and security review, day-boundary decision (UTC vs clinic-local).

### B6. Sprint 8 (release) scope, not started
Clean-machine setup verification with `setup-clinic.bat`; final demo; user guide, technical docs and deployment guide check; final report; Gates 9, 10, 11; GitHub push only after Gate 11. If the human wants the performance budgets met rather than waived, an extra hardening sprint is recommended (proposal, needs approval).

---

## Original planning tables (readiness at planning time; Status column superseded by section A)

- **Reg. sprint** = sprint allocated in the registry (baseline). **Proposed sprint** = re-sequenced allocation in `sprint-plan.md` (change request CHG-001, pending Gate 7 approval).
- Priority: P1 must · P2 should · P3 could. Points are relative size, not hours.
- Technical stories S0 are marked Ready because they need no business decision; they still need Gate 7 approval to start.

## Totals
| Allocation | S0 | S1 | S2 | S3 | S4 | S5 | S6 | Total |
|------------|----|----|----|----|----|----|----|-------|
| Registry baseline | 26 | 29 | 43 | 42 | 41 | 49 | 0 | 230 |
| Proposed (CHG-001) | 26 | 37 | 37 | 37 | 35 | 35 | 23 | 230 |
S7 (hardening and performance) and S8 (release) carry no new feature points in the proposal; see `sprint-plan.md`.

## Technical stories
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| TS-001 | Repo, tooling, lint (naming rules), formatting, hooks | P1 | 5 | S0 | S0 | Ready | none |
| TS-002 | Module loader with fault-isolation boundary + dependency checks | P1 | 5 | S0 | S0 | Ready | TS-001, ADR-004 |
| TS-003 | One-click launcher, health endpoint, port auto-pick | P1 | 5 | S0 | S0 | Ready | TS-001, TS-002, ADR-001 |
| TS-004 | Synthetic data generator and seed scripts | P1 | 3 | S0 | S0 | Ready | TS-001 |
| TS-005 | CI skeleton (lint, build, tests, audit, secret scan) | P2 | 3 | S0 | S0 | Ready | TS-001 |
| TS-006 | UI shell and design system | P1 | 5 | S0 | S0 | Ready | TS-001, TS-003, Gate 6 design system |
| TS-007 | Playwright framework base (POM base, DataProvider, data.json schema) | P1 | 5 | S1 | S1 | Ready | TS-001, TS-004, TS-006 |

## M1 AUT
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-AUT-001 | Login and logout | P1 | 3 | S1 | S1 | Not Ready (Gate 2) | TS-002, TS-003, TS-006, ADR-005, ADR-007 |
| US-AUT-002 | Role-based access control (server-side) | P1 | 5 | S1 | S1 | Not Ready (Gate 2) | US-AUT-001 |
| US-AUT-003 | User management | P1 | 5 | S1 | S1 | Not Ready (Gate 2) | US-AUT-002 |
| US-AUT-004 | Password policy and change password | P1 | 3 | S1 | S1 | Not Ready (Gate 2) | US-AUT-001 |
| US-AUT-005 | Lockout and inactivity logout | P1 | 3 | S1 | S1 | Not Ready (Gate 2) | US-AUT-001 |
| US-AUT-006 | Break-glass emergency access | P2 | 3 | S5 | S5 | Not Ready (Gate 2) | US-AUT-002, US-AUD-001 |

## M9 AUD
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-AUD-001 | Record audit events | P1 | 5 | S1 | S1 | Not Ready (Gate 2) | TS-002, ADR-010 |
| US-AUD-002 | Audit viewer with filters | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-AUD-001, US-AUT-002 |
| US-AUD-003 | Audit integrity verification | P1 | 3 | S5 | S5 | Not Ready (Gate 2) | US-AUD-001 |
| US-AUD-004 | Audit export | P2 | 2 | S5 | S5 | Not Ready (Gate 2) | US-AUD-002, US-AUT-002 |

## M2 PAT
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-PAT-001 | Register patient | P1 | 5 | S2 | S2 | Not Ready (Gate 2) | US-AUT-002, US-AUD-001, US-SET-005 |
| US-PAT-002 | Search patients | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-003 | Edit patient with change history | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-004 | Duplicate patient detection | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-005 | Allergies and chronic conditions | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-006 | Deactivate/reactivate patient | P2 | 2 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001, US-AUT-002 |
| US-PAT-007 | Privacy notice acknowledgment | P1 | 2 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-008 | PHI masking by role | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001, US-AUT-002 |

## M3 APT
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-APT-001 | Doctor schedules and availability | P1 | 5 | S2 | S2 | Not Ready (Gate 2) | US-AUT-003 |
| US-APT-002 | Book appointment | P1 | 5 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001, US-APT-001 |
| US-APT-003 | Reschedule and cancel | P1 | 3 | S2 | S3 | Not Ready (Gate 2) | US-APT-002 |
| US-APT-004 | Conflict prevention | P1 | 3 | S2 | S3 | Not Ready (Gate 2) | US-APT-002 |
| US-APT-005 | Walk-in check-in and daily queue | P1 | 5 | S3 | S3 | Not Ready (Gate 2) | US-APT-002, US-PAT-001 |
| US-APT-006 | Status flow and no-show | P2 | 2 | S3 | S3 | Not Ready (Gate 2) | US-APT-005 |

Note: US-APT-004 (conflict prevention) is logically part of booking; if the BA merges its rules into US-APT-002 acceptance criteria, the story moves to S2 with no extra points (decision at Gate 2).

## M4 VIS
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-VIS-001 | Start visit and record vitals | P1 | 5 | S3 | S3 | Not Ready (Gate 2) | US-APT-005, US-PAT-001 |
| US-VIS-002 | Diagnosis (local ICD-10 subset) | P1 | 3 | S3 | S3 | Not Ready (cited ICD-10 subset needed, G-12) | US-VIS-001 |
| US-VIS-003 | Clinical notes | P1 | 3 | S3 | S3 | Not Ready (Gate 2) | US-VIS-001 |
| US-VIS-004 | Sign and lock note | P1 | 3 | S3 | S3 | Not Ready (Gate 2) | US-VIS-003 |
| US-VIS-005 | Addendum to signed note | P1 | 3 | S3 | S3 | Not Ready (Gate 2) | US-VIS-004 |
| US-VIS-006 | Patient visit history view | P2 | 2 | S3 | S3 | Not Ready (Gate 2) | US-VIS-001 |

## M5 RX
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-RX-001 | Create prescription | P1 | 5 | S3 | S3 | Not Ready (drug catalogue source, G-12) | US-VIS-001, seeded read-only drug catalogue (TS-004) |
| US-RX-002 | Allergy and duplicate-therapy warning | P1 | 3 | S3 | S4 | Not Ready (Gate 2) | US-RX-001, US-PAT-005 |
| US-RX-003 | Print prescription | P2 | 2 | S3 | S4 | Not Ready (Gate 2) | US-RX-001 |
| US-RX-004 | Create lab order | P2 | 3 | S3 | S4 | Not Ready (Gate 2) | US-VIS-001 |
| US-RX-005 | Enter lab result | P2 | 3 | S3 | S4 | Not Ready (Gate 2) | US-RX-004 |

Note: RX-001 needs a drug list before inventory exists. Proposal: a minimal read-only drug catalogue seeded from synthetic data (no real dosing rules); INV-001 later links inventory items to catalogue entries. Needs BA/Architect confirmation.

## M6 BIL
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-BIL-001 | Service and price catalogue | P1 | 3 | S4 | S4 | Not Ready (Gate 2) | US-AUT-002 |
| US-BIL-002 | Create invoice from visit | P1 | 5 | S4 | S4 | Not Ready (Gate 2) | US-VIS-004, US-BIL-001 |
| US-BIL-003 | Discounts and tax | P1 | 3 | S4 | S4 | Not Ready (tax rate rule) | US-BIL-002 |
| US-BIL-004 | Record payment (cash / simulated card) | P1 | 5 | S4 | S4 | Not Ready (Gate 2) | US-BIL-002 |
| US-BIL-005 | Partial payments and balance | P1 | 3 | S4 | S4 | Not Ready (Gate 2) | US-BIL-004 |
| US-BIL-006 | Refund with reason and approval | P2 | 3 | S4 | S4 | Not Ready (Gate 2) | US-BIL-004, US-AUT-002 |
| US-BIL-007 | Print invoice and receipt | P2 | 2 | S4 | S4 | Not Ready (Gate 2) | US-BIL-002 |

## M7 INV
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-INV-001 | Manage inventory items | P1 | 3 | S4 | S5 | Not Ready (Gate 2) | US-AUT-002 |
| US-INV-002 | Batches and expiry | P1 | 3 | S4 | S5 | Not Ready (Gate 2) | US-INV-001 |
| US-INV-003 | Stock in and adjustment | P1 | 3 | S4 | S5 | Not Ready (Gate 2) | US-INV-002 |
| US-INV-004 | Dispense against prescription | P1 | 5 | S4 | S5 | Not Ready (Gate 2) | US-INV-003, US-RX-001 |
| US-INV-005 | Low-stock and near-expiry alerts | P2 | 3 | S4 | S5 | Not Ready (Gate 2) | US-INV-002 |

## M8 RPT
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-RPT-001 | Role-based dashboards | P1 | 5 | S5 | S6 | Not Ready (Gate 2) | US-AUT-002 and module data |
| US-RPT-002 | Appointment and patient reports | P2 | 3 | S5 | S6 | Not Ready (Gate 2) | US-APT-002, US-PAT-001 |
| US-RPT-003 | Revenue and outstanding invoices | P2 | 3 | S5 | S6 | Not Ready (Gate 2) | US-BIL-004 |
| US-RPT-004 | Stock status and expiry report | P2 | 2 | S5 | S6 | Not Ready (Gate 2) | US-INV-002 |
| US-RPT-005 | CSV and print export | P3 | 2 | S5 | S6 | Not Ready (Gate 2) | US-RPT-002, US-AUD-001 |

## M10 SET
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-SET-001 | Clinic profile and operational settings | P1 | 3 | S5 | S5 | Not Ready (Gate 2) | US-AUT-002 |
| US-SET-002 | Enable/disable modules | P2 | 3 | S5 | S6 | Not Ready (Gate 2) | TS-002, US-SET-001 |
| US-SET-003 | Encrypted local backup | P1 | 5 | S5 | S5 | Not Ready (Gate 2) | US-SET-005, US-SET-001, ADR-009 |
| US-SET-004 | Restore with verification | P1 | 5 | S5 | S6 | Not Ready (Gate 2) | US-SET-003 |
| US-SET-005 | PHI encryption at rest | P1 | 8 | S5 | **S1** | Not Ready (ADR-003 approval) | TS-002, ADR-003 |
| US-SET-006 | Retention settings | P2 | 2 | S5 | S5 | Not Ready (state unknown, default 10 years) | US-SET-001 |

## Backlog rules
- Backlog refinement after every sprint; unfinished stories carry over to the next sprint with a note.
- Stories become Ready only when acceptance criteria are approved (Gate 2) and all Definition of Ready conditions in `sprint-plan.md` hold.
- Out-of-scope items (insurance claims, real payment gateway, SMS/email, patient portal, telemedicine, HL7/FHIR, e-prescribing transmission, cloud sync, multi-clinic, mobile) are not in the backlog.
