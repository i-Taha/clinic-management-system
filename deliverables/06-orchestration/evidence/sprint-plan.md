# Sprint Plan

Version 0.1 · Owner: Project Manager · Status: **DRAFT for Gate 7 approval** · Sprints are AI-simulated, 1 simulated week each. Story points are relative effort, **not hours**.

## 1. Capacity check and re-sequencing (CHG-001)

### 1.1 Registry baseline vs assumed capacity
Initial velocity is unmeasured. Planning assumption (see `velocity.md`): **30 to 38 points per sprint, planning target 34**, to be replaced by measured velocity after S0 and S1.

| Sprint | Registry baseline pts | vs. range 30-38 |
|--------|----------------------|-----------------|
| S0 | 26 | Under (calibration sprint, setup-heavy) |
| S1 | 29 | In range |
| S2 | 43 | **Over** by 5 above top of range |
| S3 | 42 | **Over** |
| S4 | 41 | **Over** |
| S5 | 49 | **Heavily over** (11 above top; contains 8-pt encryption story + backup/restore + dashboards) |
| Total | 230 | |

### 1.2 Proposed re-sequencing (needs human approval at Gate 7)
Changes and reasons:
1. **US-SET-005 (PHI encryption at rest, 8 pts) moves from S5 to S1.** Reason: PHI tables (patients, visits) are first built in S2; building them on a field-encryption helper from the start avoids re-encrypting existing data and re-testing every PHI module later. It also removes 8 points from the overloaded S5. Security Expert reviews it in S1.
2. **Move APT-003/004 (S2 -> S3), RX-002..005 (S3 -> S4), INV (S4 -> S5), RPT-001..005, SET-002, SET-004 (S5 -> S6).** Reason: bring every sprint to <= 37 points.
3. **Insert a feature sprint S6 (23 pts, includes carry-over buffer); Hardening becomes S7 and Release S8.** Reason: total 230 points do not fit in five sprints after S0 at a realistic velocity.
4. Total scope unchanged (230 points). Number of sprints grows from S0-S7 to S0-S8.

### 1.3 Proposed allocation
| Sprint | Points | Stories |
|--------|--------|---------|
| S0 | 26 | TS-001..006 |
| S1 | **37** | TS-007, US-AUT-001..005, US-AUD-001, US-SET-005 |
| S2 | **37** | US-AUD-002, US-PAT-001..008, US-APT-001, US-APT-002 |
| S3 | **37** | US-APT-003..006, US-VIS-001..006, US-RX-001 |
| S4 | 35 | US-RX-002..005, US-BIL-001..007 |
| S5 | 35 | US-INV-001..005, US-AUT-006, US-AUD-003, US-AUD-004, US-SET-001, US-SET-003, US-SET-006 |
| S6 | 23 | US-RPT-001..005, US-SET-002, US-SET-004 (+ carry-over buffer) |
| S7 | 0 new | Hardening, regression, performance, security, accessibility |
| S8 | 0 new | Release, deployment verification, handover, GitHub push |
| **Total** | **230** | |

### 1.4 Remaining capacity concerns (honest)
- S1, S2, S3 at 37 sit at the top of the assumed range and above the target of 34. S1 is all P1 (no P2 to drop) and contains the 8-pt encryption story plus the Playwright base. Mitigation: if S0 velocity shows < 30, move US-AUT-005 or TS-007 to S2 and extend with S2b; re-plan at the S0 retrospective.
- S2, S3 each have P2 stories that can be cut first (S2: US-PAT-006; S3: US-APT-006, US-VIS-006).
- Velocity is an assumption until measured; every sprint plan is re-checked against measured velocity.

## 2. Definition of Ready (story)
Requirements understood · acceptance criteria approved (Given-When-Then) · dependencies identified · business questions resolved · estimated · QA can derive test cases · compliance impact noted · cited source exists for any clinical/legal content (G-12).

## 3. Definition of Done (story)
Implementation complete · lint (naming rules), type-check, dependency-cruiser pass · unit and API tests pass (services >= 80%) · Playwright tests for the story pass · independent review done · security checks done · compliance mapping updated · audit events verified where PHI touched · acceptance criteria satisfied · documentation and traceability updated · no open critical/high defects · app still starts with one action.

## 4. Sprint details

### S0 Foundation (26 pts)
- **Goal:** a runnable empty application skeleton that starts with one action, with enforced standards.
- **Stories:** TS-001, TS-002, TS-003, TS-004, TS-005, TS-006.
- **Dev tasks:** repo and tooling; ESLint naming rules (camelCase variables, PascalCase functions); module loader with try/catch boundary; launcher `.bat`, health endpoint, port auto-pick; synthetic data generator; CI skeleton; UI shell and tokens.
- **QA activities:** smoke test of launcher; unit test of module loader fault isolation (`TC-ISO-001`); lint rule tests; health check test (`TC-DEP-001`).
- **Dependencies:** ADR-001, ADR-004, ADR-006 approved; Node LTS and Git installed.
- **Risks:** RISK-02 (native module build), RISK-07 (naming lint friction), RISK-09 (process crash).
- **Deliverables:** skeleton running at localhost, CI workflow file, seeds, design tokens, S0 sprint report and retrospective.
- **Sprint acceptance:** start script opens browser to a shell page; health endpoint OK; a deliberately broken module does not stop the app; lint fails on a wrongly named function.

### S1 Security core (37 pts)
- **Goal:** secure, audited login with roles and PHI encryption foundation, plus test framework base.
- **Stories:** TS-007, US-AUT-001..005, US-AUD-001, US-SET-005.
- **Dev tasks:** PBKDF2-HMAC-SHA256 hashing; sessions and CSRF; RBAC middleware; user management; password policy; lockout/idle logout; audit log with hash chain; AES-256-GCM field-encryption helper and key management; Playwright POM base, DataProvider, `data.json` schema.
- **QA:** `TC-AUT-*`, `TC-AUD-001..`, `TC-SEC-*` (hash format, lockout, RBAC denial, encryption roundtrip); first Playwright specs using `data.json`.
- **Dependencies:** S0; ADR-003, ADR-005, ADR-007, ADR-010 approved.
- **Risks:** RISK-01 (HIPAA rule changes), RISK-05 (key loss), overload (see 1.4).
- **Deliverables:** working login for 6 roles, audit entries, encryption helper, Playwright base, security review report.
- **Acceptance:** demo users log in; wrong role blocked server-side; passwords stored as PBKDF2-SHA256 hashes; audit chain verifiable.

### S2 Patients and scheduling (37 pts)
- **Goal:** register, find and protect patients; book appointments.
- **Stories:** US-AUD-002, US-PAT-001..008, US-APT-001, US-APT-002.
- **Dev tasks:** patient CRUD with encrypted PHI fields; search; duplicate detection; allergies; masking; consent; schedules; booking; audit viewer.
- **QA:** `TC-PAT-*`, `TC-APT-001..`, accessibility checks on forms, boundary data (DOB, phone).
- **Dependencies:** S1 complete; encryption helper; doctor users.
- **Risks:** RISK-03 (performance of search), RISK-06 (invented data).
- **Deliverables:** patient and booking flows, audit viewer, Playwright specs, S2 report.
- **Acceptance:** receptionist registers a patient, duplicates are flagged, a booked slot is visible, every PHI access appears in the audit log.

### S3 Clinical (37 pts)
- **Goal:** complete a clinical visit with signed notes and a prescription.
- **Stories:** US-APT-003..006, US-VIS-001..006, US-RX-001.
- **Dev tasks:** reschedule/cancel; conflict rules; check-in and queue; visits, vitals, ICD-10 subset (cited), notes, sign/lock, addendum, history; prescription creation with seeded catalogue.
- **QA:** `TC-APT-*`, `TC-VIS-*`, `TC-RX-001..`; immutability tests for signed notes (G-08).
- **Dependencies:** S2; cited ICD-10 subset source; drug catalogue decision.
- **Risks:** RISK-06 (clinical data accuracy), scope creep (RISK-04).
- **Deliverables:** end-to-end visit flow, queue board, S3 report.
- **Acceptance:** doctor signs a note; edit blocked, addendum possible; prescription created for a patient.

### S4 Billing and clinical safety (35 pts)
- **Goal:** bill a visit and complete prescription safety features.
- **Stories:** US-RX-002..005, US-BIL-001..007.
- **Dev tasks:** allergy/duplicate warnings; print prescription; lab orders/results; service catalogue; invoices, tax/discount; simulated payments; balances; refunds; printing.
- **QA:** `TC-RX-*`, `TC-BIL-*`; money rounding boundaries; refund authorization; print layouts.
- **Dependencies:** S3; tax rate rule (CQ pending); BIL money-in-cents conventions.
- **Risks:** rounding errors, simulated payment must be clearly labelled.
- **Deliverables:** billing flow, safety warnings, S4 report.
- **Acceptance:** invoice totals correct to the cent; partial payment updates balance; allergy warning displays.

### S5 Pharmacy, audit and backup (35 pts)
- **Goal:** inventory and dispensing, break-glass, audit verification/export, backup.
- **Stories:** US-INV-001..005, US-AUT-006, US-AUD-003, US-AUD-004, US-SET-001, US-SET-003, US-SET-006.
- **Dev tasks:** inventory, batches, expiry blocking, dispensing decrement, alerts; break-glass; audit verify/export; settings; encrypted backup; retention config.
- **QA:** `TC-INV-*`, `TC-AUT-006`, `TC-AUD-*`, `TC-SET-*`; backup file decrypt/checksum test.
- **Dependencies:** S3 (RX-001), S1 (encryption), key management.
- **Risks:** RISK-05, RISK-09.
- **Deliverables:** dispensing flow, backup file created and checksum-verified, S5 report.
- **Acceptance:** expired stock cannot be dispensed; backup created encrypted; audit integrity check passes.

### S6 Reports, restore and carry-over (23 pts)
- **Goal:** dashboards and reports, restore, module toggles, absorb carry-over.
- **Stories:** US-RPT-001..005, US-SET-002, US-SET-004.
- **Dev tasks:** dashboards per role; reports; CSV/print export (audited); module enable/disable; restore with verification.
- **QA:** `TC-RPT-*`, `TC-SET-*`, `TC-ISO-*` (disable a module, others work), restore round trip.
- **Dependencies:** S5; all module data.
- **Risks:** report query performance (RISK-03).
- **Deliverables:** reports and dashboards, restore verified, S6 report. Buffer of ~11 points for carry-over and defects.
- **Acceptance:** restore reproduces data hash-identical; disabling a module leaves others working.

### S7 Hardening and performance (0 new points)
- **Goal:** release-quality confidence.
- **Work:** full regression; accessibility audit; **JMeter** and **NBomber** load/stress/soak; security review (OWASP ASVS L2 checklist); dependency/secret scans; defect burn-down; documentation sync; compliance matrix finalized.
- **Deliverables:** test execution report, performance report in `testing/performance/reports/`, security sign-off, updated bug log.
- **Acceptance:** performance targets met or documented; no open critical/high defects.
- **Dependencies/Risks:** RISK-08 (Java/.NET setup), RISK-03.

### S8 Release (0 new points)
- **Goal:** deliver.
- **Work:** clean-machine setup verification with `setup-clinic.bat`; final demo; user guide, technical docs, deployment guide checked; final report; **GitHub push after Gate 11 approval**.
- **Acceptance:** one-click start verified; human approvals Gates 9, 10, 11 recorded.

## 5. Sprint ceremonies and gates
Plan (Gate 7) -> Implement -> Test -> Security check -> Independent review -> Demo (offered) -> Gate 8 -> Sprint review report -> Retrospective (`planning/retrospectives/sprint-N-retrospective.md`) -> Backlog refinement and sprint-plan update.
