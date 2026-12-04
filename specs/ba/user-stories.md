# User Stories

Status: DRAFT v0.1 (pending Gate 2) · Source of IDs: `id-registry.md` · Format: As a [user], I want [feature], so that [business value].

Totals: 65 stories, 230 story points.

| ID | Title | Pts | Pri | Sprint |
|----|-------|-----|-----|--------|
| TS-001 | Repo, tooling, lint (naming rules), formatting, hooks | 5 | P1 | S0 |
| TS-002 | Module loader with fault-isolation boundary + dependency checks | 5 | P1 | S0 |
| TS-003 | One-click launcher, health endpoint, port auto-pick | 5 | P1 | S0 |
| TS-004 | Synthetic data generator and seed scripts | 3 | P1 | S0 |
| TS-005 | CI skeleton (lint, build, tests, audit, secret scan) | 3 | P2 | S0 |
| TS-006 | UI shell and design system (tokens, layout, motion rules) | 5 | P1 | S0 |
| TS-007 | Playwright framework base: POM base classes, DataProvider, data.json schema | 5 | P1 | S1 |
| US-AUT-001 | Login and logout | 3 | P1 | S1 |
| US-AUT-002 | Role-based access control (server-side) | 5 | P1 | S1 |
| US-AUT-003 | User management (create, edit, deactivate, reset) | 5 | P1 | S1 |
| US-AUT-004 | Password policy and change password | 3 | P1 | S1 |
| US-AUT-005 | Lockout after failed attempts and inactivity logout | 3 | P1 | S1 |
| US-AUT-006 | Break-glass emergency access | 3 | P2 | S5 |
| US-AUD-001 | Record audit events for every PHI/auth action | 5 | P1 | S1 |
| US-AUD-002 | Audit viewer with filters | 3 | P1 | S2 |
| US-AUD-003 | Audit integrity verification (hash chain) | 3 | P1 | S5 |
| US-AUD-004 | Audit export (permission-gated, audited) | 2 | P2 | S5 |
| US-PAT-001 | Register patient | 5 | P1 | S2 |
| US-PAT-002 | Search patients | 3 | P1 | S2 |
| US-PAT-003 | Edit patient with change history | 3 | P1 | S2 |
| US-PAT-004 | Duplicate patient detection | 3 | P1 | S2 |
| US-PAT-005 | Allergies and chronic conditions | 3 | P1 | S2 |
| US-PAT-006 | Deactivate/reactivate patient (soft) | 2 | P2 | S2 |
| US-PAT-007 | Privacy notice acknowledgment record | 2 | P1 | S2 |
| US-PAT-008 | PHI masking by role | 3 | P1 | S2 |
| US-APT-001 | Doctor schedules and availability | 5 | P1 | S2 |
| US-APT-002 | Book appointment | 5 | P1 | S2 |
| US-APT-003 | Reschedule and cancel appointment | 3 | P1 | S2 |
| US-APT-004 | Conflict prevention | 3 | P1 | S2 |
| US-APT-005 | Walk-in check-in and daily queue | 5 | P1 | S3 |
| US-APT-006 | Status flow and no-show marking | 2 | P2 | S3 |
| US-VIS-001 | Start visit and record vitals | 5 | P1 | S3 |
| US-VIS-002 | Diagnosis using local ICD-10 subset | 3 | P1 | S3 |
| US-VIS-003 | Clinical notes | 3 | P1 | S3 |
| US-VIS-004 | Sign and lock note | 3 | P1 | S3 |
| US-VIS-005 | Addendum to signed note | 3 | P1 | S3 |
| US-VIS-006 | Patient visit history view | 2 | P2 | S3 |
| US-RX-001 | Create prescription | 5 | P1 | S3 |
| US-RX-002 | Allergy and duplicate-therapy warning (advisory) | 3 | P1 | S3 |
| US-RX-003 | Print prescription | 2 | P2 | S3 |
| US-RX-004 | Create lab order | 3 | P2 | S3 |
| US-RX-005 | Enter lab result | 3 | P2 | S3 |
| US-BIL-001 | Service and price catalogue | 3 | P1 | S4 |
| US-BIL-002 | Create invoice from visit | 5 | P1 | S4 |
| US-BIL-003 | Discounts and tax | 3 | P1 | S4 |
| US-BIL-004 | Record payment (cash / simulated card) | 5 | P1 | S4 |
| US-BIL-005 | Partial payments and outstanding balance | 3 | P1 | S4 |
| US-BIL-006 | Refund with reason and approval | 3 | P2 | S4 |
| US-BIL-007 | Print invoice and receipt | 2 | P2 | S4 |
| US-INV-001 | Manage inventory items | 3 | P1 | S4 |
| US-INV-002 | Batches and expiry | 3 | P1 | S4 |
| US-INV-003 | Stock in and adjustment with reason | 3 | P1 | S4 |
| US-INV-004 | Dispense against prescription | 5 | P1 | S4 |
| US-INV-005 | Low-stock and near-expiry alerts | 3 | P2 | S4 |
| US-RPT-001 | Role-based dashboards | 5 | P1 | S5 |
| US-RPT-002 | Appointment and patient reports | 3 | P2 | S5 |
| US-RPT-003 | Revenue and outstanding-invoice reports | 3 | P2 | S5 |
| US-RPT-004 | Stock status and expiry report | 2 | P2 | S5 |
| US-RPT-005 | CSV and print export (permission-gated, audited) | 2 | P3 | S5 |
| US-SET-001 | Clinic profile and operational settings | 3 | P1 | S5 |
| US-SET-002 | Enable/disable modules | 3 | P2 | S5 |
| US-SET-003 | Encrypted local backup | 5 | P1 | S5 |
| US-SET-004 | Restore from backup with verification | 5 | P1 | S5 |
| US-SET-005 | PHI encryption at rest | 8 | P1 | S5 |
| US-SET-006 | Retention settings | 2 | P2 | S5 |

## TS-001 — Repo, tooling, lint (naming rules), formatting, hooks

**Story:** As a developer, I want a configured repository with strict TypeScript, ESLint naming rules (camelCase variables, PascalCase functions), Prettier and pre-commit hooks, so that naming and quality standards are enforced automatically instead of by memory.

| Field | Value |
|-------|-------|
| Role | Developer |
| Requirement | FR-TS-001 |
| Business value | naming and quality standards are enforced automatically instead of by memory |
| Acceptance criteria | AC-TS-001-1, AC-TS-001-2, AC-TS-001-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | None |
| Sprint | S0 |
| Business rules | BR-GEN-03 |
| Related test scenarios | TC-TS-001, TC-TS-002, TC-TS-003, TC-TS-019, TC-TS-020 |

## TS-002 — Module loader with fault-isolation boundary + dependency checks

**Story:** As a developer, I want a module loader that wraps each module in an error boundary and a dependency check that forbids cross-module internal imports and cycles, so that one failing module cannot take down the others.

| Field | Value |
|-------|-------|
| Role | Developer |
| Requirement | FR-TS-002 |
| Business value | one failing module cannot take down the others |
| Acceptance criteria | AC-TS-002-1, AC-TS-002-2, AC-TS-002-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | TS-001 |
| Sprint | S0 |
| Business rules | BR-GEN-04 |
| Related test scenarios | TC-TS-004, TC-TS-005, TC-TS-021, TC-TS-022 |

## TS-003 — One-click launcher, health endpoint, port auto-pick

**Story:** As a clinic operator, I want to start the whole clinic system by double-clicking one file, so that I never need several terminals, instances or a separate database service.

| Field | Value |
|-------|-------|
| Role | Clinic Operator |
| Requirement | FR-TS-003 |
| Business value | I never need several terminals, instances or a separate database service |
| Acceptance criteria | AC-TS-003-1, AC-TS-003-2, AC-TS-003-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | TS-001 |
| Sprint | S0 |
| Business rules | BR-GEN-05 |
| Related test scenarios | TC-TS-006, TC-TS-007, TC-TS-008, TC-TS-023 |

## TS-004 — Synthetic data generator and seed scripts

**Story:** As a developer, I want a deterministic generator that seeds fictional users, patients, doctors, drugs, services and appointments, so that development, demos and tests never need real patient data.

| Field | Value |
|-------|-------|
| Role | Developer |
| Requirement | FR-TS-004 |
| Business value | development, demos and tests never need real patient data |
| Acceptance criteria | AC-TS-004-1, AC-TS-004-2 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | TS-001 |
| Sprint | S0 |
| Business rules | BR-GEN-01 |
| Related test scenarios | TC-TS-009, TC-TS-010 |

## TS-005 — CI skeleton (lint, build, tests, audit, secret scan)

**Story:** As a developer, I want a GitHub Actions workflow that runs lint, build, tests, dependency audit and secret scan, so that regressions and vulnerabilities are caught on every push.

| Field | Value |
|-------|-------|
| Role | Developer |
| Requirement | FR-TS-005 |
| Business value | regressions and vulnerabilities are caught on every push |
| Acceptance criteria | AC-TS-005-1, AC-TS-005-2 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | TS-001 |
| Sprint | S0 |
| Business rules | BR-GEN-03 |
| Related test scenarios | TC-TS-011, TC-TS-012, TC-TS-024 |

## TS-006 — UI shell and design system (tokens, layout, motion rules)

**Story:** As a developer, I want a UI shell with navigation, design tokens and motion rules, so that all modules share one clean, accessible, consistent look.

| Field | Value |
|-------|-------|
| Role | Developer |
| Requirement | FR-TS-006 |
| Business value | all modules share one clean, accessible, consistent look |
| Acceptance criteria | AC-TS-006-1, AC-TS-006-2, AC-TS-006-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | TS-001 |
| Sprint | S0 |
| Business rules | BR-GEN-06 |
| Related test scenarios | TC-TS-013, TC-TS-014, TC-TS-015, TC-TS-025 |

## TS-007 — Playwright framework base: POM base classes, DataProvider, data.json schema

**Story:** As a tester, I want a Playwright TypeScript framework with Page Object base classes and a typed DataProvider reading one data.json, so that test data is changed in one place only.

| Field | Value |
|-------|-------|
| Role | Tester |
| Requirement | FR-TS-007 |
| Business value | test data is changed in one place only |
| Acceptance criteria | AC-TS-007-1, AC-TS-007-2, AC-TS-007-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | TS-001, TS-003 |
| Sprint | S1 |
| Business rules | BR-GEN-07 |
| Related test scenarios | TC-TS-016, TC-TS-017, TC-TS-018, TC-TS-026 |

## US-AUT-001 — Login and logout

**Story:** As a signed-in staff member (any role), I want to log in with my username and password and log out when I finish, so that only authorized staff can reach clinic data.

| Field | Value |
|-------|-------|
| Role | All |
| Requirement | FR-AUT-001 |
| Business value | only authorized staff can reach clinic data |
| Acceptance criteria | AC-AUT-001-1, AC-AUT-001-2, AC-AUT-001-3, AC-AUT-001-4 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | TS-003, TS-006 |
| Sprint | S1 |
| Business rules | BR-AUT-01, BR-AUT-07 |
| Related test scenarios | TC-AUT-001, TC-AUT-002, TC-AUT-003, TC-AUT-004, TC-AUT-005, TC-AUT-029 |

## US-AUT-002 — Role-based access control (server-side)

**Story:** As a signed-in staff member (any role), I want access limited to the functions my role needs, enforced on the server, so that staff see only the minimum necessary information.

| Field | Value |
|-------|-------|
| Role | All |
| Requirement | FR-AUT-002 |
| Business value | staff see only the minimum necessary information |
| Acceptance criteria | AC-AUT-002-1, AC-AUT-002-2, AC-AUT-002-3, AC-AUT-002-4, AC-AUT-002-5 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-AUT-001 |
| Sprint | S1 |
| Business rules | BR-AUT-06 |
| Related test scenarios | TC-AUT-006, TC-AUT-007, TC-AUT-008, TC-AUT-009, TC-AUT-030, TC-AUT-031, TC-AUT-032 |

## US-AUT-003 — User management (create, edit, deactivate, reset)

**Story:** As a Admin, I want to create, edit, deactivate and reset passwords for staff accounts, so that access follows staff changes without sharing accounts.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-AUT-003 |
| Business value | access follows staff changes without sharing accounts |
| Acceptance criteria | AC-AUT-003-1, AC-AUT-003-2, AC-AUT-003-3, AC-AUT-003-4, AC-AUT-003-5 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-AUT-002, US-AUD-001 |
| Sprint | S1 |
| Business rules | BR-AUT-01, BR-AUT-02, BR-AUT-07, BR-AUT-09 |
| Related test scenarios | TC-AUT-010, TC-AUT-011, TC-AUT-012, TC-AUT-013, TC-AUT-014, TC-AUT-015, TC-AUT-033 |

## US-AUT-004 — Password policy and change password

**Story:** As a signed-in staff member (any role), I want to change my password under a clear password policy, so that my account stays protected.

| Field | Value |
|-------|-------|
| Role | All |
| Requirement | FR-AUT-004 |
| Business value | my account stays protected |
| Acceptance criteria | AC-AUT-004-1, AC-AUT-004-2, AC-AUT-004-3, AC-AUT-004-4, AC-AUT-004-5 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-AUT-001 |
| Sprint | S1 |
| Business rules | BR-AUT-03 |
| Related test scenarios | TC-AUT-016, TC-AUT-017, TC-AUT-018, TC-AUT-019, TC-AUT-020 |

## US-AUT-005 — Lockout after failed attempts and inactivity logout

**Story:** As a signed-in staff member (any role), I want my account to lock after repeated failed logins and my session to end when I am idle, so that unattended or guessed access is limited.

| Field | Value |
|-------|-------|
| Role | All |
| Requirement | FR-AUT-005 |
| Business value | unattended or guessed access is limited |
| Acceptance criteria | AC-AUT-005-1, AC-AUT-005-2, AC-AUT-005-3, AC-AUT-005-4 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-AUT-001 |
| Sprint | S1 |
| Business rules | BR-AUT-04, BR-AUT-05 |
| Related test scenarios | TC-AUT-021, TC-AUT-022, TC-AUT-023, TC-AUT-024, TC-AUT-034 |

## US-AUT-006 — Break-glass emergency access

**Story:** As a Doctor or Nurse, I want to use a logged emergency override to open a restricted patient record when delay would harm care, so that urgent care is not blocked while access remains accountable.

| Field | Value |
|-------|-------|
| Role | Doctor, Nurse |
| Requirement | FR-AUT-006 |
| Business value | urgent care is not blocked while access remains accountable |
| Acceptance criteria | AC-AUT-006-1, AC-AUT-006-2, AC-AUT-006-3, AC-AUT-006-4 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | US-AUT-002, US-AUD-001 |
| Sprint | S5 |
| Business rules | BR-AUT-08 |
| Related test scenarios | TC-AUT-025, TC-AUT-026, TC-AUT-027, TC-AUT-028, TC-AUT-035 |

## US-AUD-001 — Record audit events for every PHI/auth action

**Story:** As a the system, I want every PHI read, create, update, export, print and authentication event recorded in an append-only audit log, so that the clinic can account for who accessed or changed patient data.

| Field | Value |
|-------|-------|
| Role | System |
| Requirement | FR-AUD-001 |
| Business value | the clinic can account for who accessed or changed patient data |
| Acceptance criteria | AC-AUD-001-1, AC-AUD-001-2, AC-AUD-001-3, AC-AUD-001-4, AC-AUD-001-5 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | TS-002, US-AUT-001 |
| Sprint | S1 |
| Business rules | BR-AUD-01, BR-AUD-02, BR-AUD-03, BR-AUD-04, BR-AUD-07 |
| Related test scenarios | TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005, TC-AUD-015 |

## US-AUD-002 — Audit viewer with filters

**Story:** As a Admin, I want to view and filter the audit log by user, date range, action and entity, so that I can review access and investigate incidents.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-AUD-002 |
| Business value | I can review access and investigate incidents |
| Acceptance criteria | AC-AUD-002-1, AC-AUD-002-2, AC-AUD-002-3, AC-AUD-002-4 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-AUD-001 |
| Sprint | S2 |
| Business rules | BR-AUD-01, BR-AUD-06 |
| Related test scenarios | TC-AUD-006, TC-AUD-007, TC-AUD-008, TC-AUD-016 |

## US-AUD-003 — Audit integrity verification (hash chain)

**Story:** As a Admin, I want to verify the audit log's hash chain, so that tampering with audit records is detectable.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-AUD-003 |
| Business value | tampering with audit records is detectable |
| Acceptance criteria | AC-AUD-003-1, AC-AUD-003-2, AC-AUD-003-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-AUD-001 |
| Sprint | S5 |
| Business rules | BR-AUD-03 |
| Related test scenarios | TC-AUD-009, TC-AUD-010, TC-AUD-011 |

## US-AUD-004 — Audit export (permission-gated, audited)

**Story:** As a Admin, I want to export audit entries with a stated reason, so that I can provide records for compliance review.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-AUD-004 |
| Business value | I can provide records for compliance review |
| Acceptance criteria | AC-AUD-004-1, AC-AUD-004-2, AC-AUD-004-3 |
| Priority | P2 |
| Story points | 2 |
| Dependencies | US-AUD-002 |
| Sprint | S5 |
| Business rules | BR-AUD-06 |
| Related test scenarios | TC-AUD-012, TC-AUD-013, TC-AUD-014 |

## US-PAT-001 — Register patient

**Story:** As a Receptionist, I want to register a new patient with demographics and an emergency contact, so that patients can be scheduled and treated with a unique record.

| Field | Value |
|-------|-------|
| Role | Receptionist |
| Requirement | FR-PAT-001 |
| Business value | patients can be scheduled and treated with a unique record |
| Acceptance criteria | AC-PAT-001-1, AC-PAT-001-2, AC-PAT-001-3, AC-PAT-001-4 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-AUT-002, US-AUD-001, TS-006 |
| Sprint | S2 |
| Business rules | BR-PAT-01, BR-PAT-02, BR-PAT-03 |
| Related test scenarios | TC-PAT-001, TC-PAT-002, TC-PAT-003, TC-PAT-004, TC-PAT-005 |

## US-PAT-002 — Search patients

**Story:** As a Receptionist, Doctor or Nurse, I want to search patients by name, MRN, date of birth or phone, so that I can find the right record quickly.

| Field | Value |
|-------|-------|
| Role | Reception, Doctor, Nurse |
| Requirement | FR-PAT-002 |
| Business value | I can find the right record quickly |
| Acceptance criteria | AC-PAT-002-1, AC-PAT-002-2, AC-PAT-002-3, AC-PAT-002-4, AC-PAT-002-5 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-PAT-001 |
| Sprint | S2 |
| Business rules | BR-PAT-07, BR-AUD-01 |
| Related test scenarios | TC-PAT-006, TC-PAT-007, TC-PAT-008, TC-PAT-009, TC-PAT-028 |

## US-PAT-003 — Edit patient with change history

**Story:** As a Receptionist or Nurse, I want to edit patient demographics and see who changed what and when, so that records stay accurate and accountable.

| Field | Value |
|-------|-------|
| Role | Receptionist, Nurse |
| Requirement | FR-PAT-003 |
| Business value | records stay accurate and accountable |
| Acceptance criteria | AC-PAT-003-1, AC-PAT-003-2, AC-PAT-003-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-PAT-001 |
| Sprint | S2 |
| Business rules | BR-PAT-01, BR-PAT-08 |
| Related test scenarios | TC-PAT-010, TC-PAT-011, TC-PAT-012, TC-PAT-029, TC-PAT-030 |

## US-PAT-004 — Duplicate patient detection

**Story:** As a Receptionist, I want a warning when a new patient may duplicate an existing one, so that duplicate records are avoided.

| Field | Value |
|-------|-------|
| Role | Receptionist |
| Requirement | FR-PAT-004 |
| Business value | duplicate records are avoided |
| Acceptance criteria | AC-PAT-004-1, AC-PAT-004-2, AC-PAT-004-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-PAT-001 |
| Sprint | S2 |
| Business rules | BR-PAT-04 |
| Related test scenarios | TC-PAT-013, TC-PAT-014, TC-PAT-015, TC-PAT-031 |

## US-PAT-005 — Allergies and chronic conditions

**Story:** As a Nurse or Doctor, I want to record a patient's allergies and chronic conditions, so that clinicians see them on every visit.

| Field | Value |
|-------|-------|
| Role | Nurse, Doctor |
| Requirement | FR-PAT-005 |
| Business value | clinicians see them on every visit |
| Acceptance criteria | AC-PAT-005-1, AC-PAT-005-2, AC-PAT-005-3, AC-PAT-005-4 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-PAT-001 |
| Sprint | S2 |
| Business rules | BR-PAT-08 |
| Related test scenarios | TC-PAT-016, TC-PAT-017, TC-PAT-018, TC-PAT-019, TC-PAT-032, TC-PAT-033 |

## US-PAT-006 — Deactivate/reactivate patient (soft)

**Story:** As a Admin, I want to deactivate and reactivate patient records, so that no clinical data is ever hard-deleted.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-PAT-006 |
| Business value | no clinical data is ever hard-deleted |
| Acceptance criteria | AC-PAT-006-1, AC-PAT-006-2, AC-PAT-006-3, AC-PAT-006-4 |
| Priority | P2 |
| Story points | 2 |
| Dependencies | US-PAT-001 |
| Sprint | S2 |
| Business rules | BR-PAT-05 |
| Related test scenarios | TC-PAT-020, TC-PAT-021, TC-PAT-022, TC-PAT-034, TC-PAT-035 |

## US-PAT-007 — Privacy notice acknowledgment record

**Story:** As a Receptionist, I want to record that a patient acknowledged the clinic's privacy notice, so that the clinic can show the acknowledgment on file.

| Field | Value |
|-------|-------|
| Role | Receptionist |
| Requirement | FR-PAT-007 |
| Business value | the clinic can show the acknowledgment on file |
| Acceptance criteria | AC-PAT-007-1, AC-PAT-007-2 |
| Priority | P1 |
| Story points | 2 |
| Dependencies | US-PAT-001 |
| Sprint | S2 |
| Business rules | BR-PAT-06 |
| Related test scenarios | TC-PAT-023, TC-PAT-024, TC-PAT-036 |

## US-PAT-008 — PHI masking by role

**Story:** As a signed-in staff member (any role), I want to see only the patient fields my role needs, so that the minimum necessary standard is followed.

| Field | Value |
|-------|-------|
| Role | All |
| Requirement | FR-PAT-008 |
| Business value | the minimum necessary standard is followed |
| Acceptance criteria | AC-PAT-008-1, AC-PAT-008-2, AC-PAT-008-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-AUT-002, US-PAT-001 |
| Sprint | S2 |
| Business rules | BR-PAT-07 |
| Related test scenarios | TC-PAT-025, TC-PAT-026, TC-PAT-027, TC-PAT-037, TC-PAT-038 |

## US-APT-001 — Doctor schedules and availability

**Story:** As a Admin, I want to define each doctor's weekly availability and time off, so that appointments can only be booked when the doctor works.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-APT-001 |
| Business value | appointments can only be booked when the doctor works |
| Acceptance criteria | AC-APT-001-1, AC-APT-001-2, AC-APT-001-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-AUT-003 |
| Sprint | S2 |
| Business rules | BR-APT-01, BR-APT-04 |
| Related test scenarios | TC-APT-001, TC-APT-002, TC-APT-003, TC-APT-004 |

## US-APT-002 — Book appointment

**Story:** As a Receptionist, I want to book an appointment for a patient with a doctor in a free slot, so that patients are seen at a planned time.

| Field | Value |
|-------|-------|
| Role | Receptionist |
| Requirement | FR-APT-002 |
| Business value | patients are seen at a planned time |
| Acceptance criteria | AC-APT-002-1, AC-APT-002-2, AC-APT-002-3, AC-APT-002-4 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-PAT-001, US-APT-001 |
| Sprint | S2 |
| Business rules | BR-APT-02, BR-APT-04, BR-APT-08 |
| Related test scenarios | TC-APT-005, TC-APT-006, TC-APT-007, TC-APT-008, TC-APT-023 |

## US-APT-003 — Reschedule and cancel appointment

**Story:** As a Receptionist, I want to reschedule or cancel an appointment with a reason, so that schedule changes are accurate and traceable.

| Field | Value |
|-------|-------|
| Role | Receptionist |
| Requirement | FR-APT-003 |
| Business value | schedule changes are accurate and traceable |
| Acceptance criteria | AC-APT-003-1, AC-APT-003-2, AC-APT-003-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-APT-002 |
| Sprint | S2 |
| Business rules | BR-APT-05, BR-APT-06 |
| Related test scenarios | TC-APT-009, TC-APT-010, TC-APT-011, TC-APT-012, TC-APT-024 |

## US-APT-004 — Conflict prevention

**Story:** As a the system, I want double-booking prevented for doctors and patients, so that no one is scheduled twice at the same time.

| Field | Value |
|-------|-------|
| Role | System |
| Requirement | FR-APT-004 |
| Business value | no one is scheduled twice at the same time |
| Acceptance criteria | AC-APT-004-1, AC-APT-004-2, AC-APT-004-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-APT-002 |
| Sprint | S2 |
| Business rules | BR-APT-02, BR-APT-03 |
| Related test scenarios | TC-APT-013, TC-APT-014, TC-APT-015, TC-APT-025 |

## US-APT-005 — Walk-in check-in and daily queue

**Story:** As a Receptionist or Nurse, I want to check in walk-ins and scheduled patients and see today's queue, so that waiting patients are handled in an orderly way.

| Field | Value |
|-------|-------|
| Role | Receptionist, Nurse |
| Requirement | FR-APT-005 |
| Business value | waiting patients are handled in an orderly way |
| Acceptance criteria | AC-APT-005-1, AC-APT-005-2, AC-APT-005-3, AC-APT-005-4 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-APT-002 |
| Sprint | S3 |
| Business rules | BR-APT-06, BR-APT-08 |
| Related test scenarios | TC-APT-016, TC-APT-017, TC-APT-018, TC-APT-019, TC-APT-026 |

## US-APT-006 — Status flow and no-show marking

**Story:** As a Receptionist or Doctor, I want appointment statuses to follow a defined flow and to mark no-shows, so that queue and reports reflect what really happened.

| Field | Value |
|-------|-------|
| Role | Receptionist, Doctor |
| Requirement | FR-APT-006 |
| Business value | queue and reports reflect what really happened |
| Acceptance criteria | AC-APT-006-1, AC-APT-006-2, AC-APT-006-3, AC-APT-006-4 |
| Priority | P2 |
| Story points | 2 |
| Dependencies | US-APT-005 |
| Sprint | S3 |
| Business rules | BR-APT-06, BR-APT-07 |
| Related test scenarios | TC-APT-020, TC-APT-021, TC-APT-022 |

## US-VIS-001 — Start visit and record vitals

**Story:** As a Nurse or Doctor, I want to start a visit for a checked-in patient and record vitals, so that clinical data is captured consistently.

| Field | Value |
|-------|-------|
| Role | Nurse, Doctor |
| Requirement | FR-VIS-001 |
| Business value | clinical data is captured consistently |
| Acceptance criteria | AC-VIS-001-1, AC-VIS-001-2, AC-VIS-001-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-APT-005, US-PAT-005 |
| Sprint | S3 |
| Business rules | BR-VIS-01, BR-VIS-02 |
| Related test scenarios | TC-VIS-001, TC-VIS-002, TC-VIS-003, TC-VIS-004 |

## US-VIS-002 — Diagnosis using local ICD-10 subset

**Story:** As a Doctor, I want to add diagnoses by searching the local ICD-10 code list, so that diagnoses are coded consistently without invented codes.

| Field | Value |
|-------|-------|
| Role | Doctor |
| Requirement | FR-VIS-002 |
| Business value | diagnoses are coded consistently without invented codes |
| Acceptance criteria | AC-VIS-002-1, AC-VIS-002-2, AC-VIS-002-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-VIS-001 |
| Sprint | S3 |
| Business rules | BR-VIS-03 |
| Related test scenarios | TC-VIS-005, TC-VIS-006, TC-VIS-007 |

## US-VIS-003 — Clinical notes

**Story:** As a Doctor, I want to write chief complaint, history, examination and plan, so that the visit is documented.

| Field | Value |
|-------|-------|
| Role | Doctor |
| Requirement | FR-VIS-003 |
| Business value | the visit is documented |
| Acceptance criteria | AC-VIS-003-1, AC-VIS-003-2, AC-VIS-003-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-VIS-001 |
| Sprint | S3 |
| Business rules | BR-VIS-01, BR-VIS-06 |
| Related test scenarios | TC-VIS-008, TC-VIS-009, TC-VIS-010, TC-VIS-019, TC-VIS-020 |

## US-VIS-004 — Sign and lock note

**Story:** As a Doctor, I want to sign and lock my visit note, so that the signed record is a reliable legal-quality record.

| Field | Value |
|-------|-------|
| Role | Doctor |
| Requirement | FR-VIS-004 |
| Business value | the signed record is a reliable legal-quality record |
| Acceptance criteria | AC-VIS-004-1, AC-VIS-004-2, AC-VIS-004-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-VIS-003 |
| Sprint | S3 |
| Business rules | BR-VIS-04, BR-VIS-06 |
| Related test scenarios | TC-VIS-011, TC-VIS-012, TC-VIS-013, TC-VIS-021 |

## US-VIS-005 — Addendum to signed note

**Story:** As a Doctor, I want to add a dated addendum to a signed note, so that corrections are made without altering the original.

| Field | Value |
|-------|-------|
| Role | Doctor |
| Requirement | FR-VIS-005 |
| Business value | corrections are made without altering the original |
| Acceptance criteria | AC-VIS-005-1, AC-VIS-005-2, AC-VIS-005-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-VIS-004 |
| Sprint | S3 |
| Business rules | BR-VIS-05 |
| Related test scenarios | TC-VIS-014, TC-VIS-015, TC-VIS-016, TC-VIS-022 |

## US-VIS-006 — Patient visit history view

**Story:** As a Doctor or Nurse, I want to view a patient's previous visits, so that I can treat with context.

| Field | Value |
|-------|-------|
| Role | Doctor, Nurse |
| Requirement | FR-VIS-006 |
| Business value | I can treat with context |
| Acceptance criteria | AC-VIS-006-1, AC-VIS-006-2 |
| Priority | P2 |
| Story points | 2 |
| Dependencies | US-VIS-004 |
| Sprint | S3 |
| Business rules | BR-AUD-01, BR-PAT-07 |
| Related test scenarios | TC-VIS-017, TC-VIS-018, TC-VIS-023 |

## US-RX-001 — Create prescription

**Story:** As a Doctor, I want to add prescription lines (drug, dose, frequency, duration, instructions) to a visit, so that the pharmacist and patient know exactly what to dispense and take.

| Field | Value |
|-------|-------|
| Role | Doctor |
| Requirement | FR-RX-001 |
| Business value | the pharmacist and patient know exactly what to dispense and take |
| Acceptance criteria | AC-RX-001-1, AC-RX-001-2, AC-RX-001-3, AC-RX-001-4 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-VIS-001, US-INV-001 |
| Sprint | S3 |
| Business rules | BR-RX-01, BR-RX-03, BR-RX-05 |
| Related test scenarios | TC-RX-001, TC-RX-002, TC-RX-003, TC-RX-004, TC-RX-016 |

## US-RX-002 — Allergy and duplicate-therapy warning (advisory)

**Story:** As a Doctor, I want an advisory warning when a drug matches a recorded allergy or an active prescription of the same drug, so that obvious risks are surfaced while the clinical decision stays mine.

| Field | Value |
|-------|-------|
| Role | Doctor |
| Requirement | FR-RX-002 |
| Business value | obvious risks are surfaced while the clinical decision stays mine |
| Acceptance criteria | AC-RX-002-1, AC-RX-002-2, AC-RX-002-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-RX-001, US-PAT-005 |
| Sprint | S3 |
| Business rules | BR-RX-02, BR-RX-06, BR-RX-08 |
| Related test scenarios | TC-RX-005, TC-RX-006, TC-RX-007, TC-RX-008 |

## US-RX-003 — Print prescription

**Story:** As a Doctor or Pharmacist, I want to print a prescription, so that the patient can take it to be dispensed.

| Field | Value |
|-------|-------|
| Role | Doctor, Pharmacist |
| Requirement | FR-RX-003 |
| Business value | the patient can take it to be dispensed |
| Acceptance criteria | AC-RX-003-1, AC-RX-003-2 |
| Priority | P2 |
| Story points | 2 |
| Dependencies | US-RX-001 |
| Sprint | S3 |
| Business rules | BR-RX-04, BR-AUD-01 |
| Related test scenarios | TC-RX-009, TC-RX-010, TC-RX-017 |

## US-RX-004 — Create lab order

**Story:** As a Doctor, I want to order lab tests for a visit, so that tests are tracked to their results.

| Field | Value |
|-------|-------|
| Role | Doctor |
| Requirement | FR-RX-004 |
| Business value | tests are tracked to their results |
| Acceptance criteria | AC-RX-004-1, AC-RX-004-2 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | US-VIS-001 |
| Sprint | S3 |
| Business rules | BR-RX-07 |
| Related test scenarios | TC-RX-011, TC-RX-012 |

## US-RX-005 — Enter lab result

**Story:** As a Nurse, I want to enter a lab result manually, so that results are available to the Doctor.

| Field | Value |
|-------|-------|
| Role | Nurse |
| Requirement | FR-RX-005 |
| Business value | results are available to the Doctor |
| Acceptance criteria | AC-RX-005-1, AC-RX-005-2, AC-RX-005-3 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | US-RX-004 |
| Sprint | S3 |
| Business rules | BR-RX-07 |
| Related test scenarios | TC-RX-013, TC-RX-014, TC-RX-015, TC-RX-018 |

## US-BIL-001 — Service and price catalogue

**Story:** As a Admin or Billing Clerk, I want to maintain billable services with code and price, so that invoices use consistent prices.

| Field | Value |
|-------|-------|
| Role | Admin, BillingClerk |
| Requirement | FR-BIL-001 |
| Business value | invoices use consistent prices |
| Acceptance criteria | AC-BIL-001-1, AC-BIL-001-2, AC-BIL-001-3, AC-BIL-001-4 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-AUT-002 |
| Sprint | S4 |
| Business rules | BR-BIL-01 |
| Related test scenarios | TC-BIL-001, TC-BIL-002, TC-BIL-003, TC-BIL-004, TC-BIL-005, TC-BIL-026 |

## US-BIL-002 — Create invoice from visit

**Story:** As a Billing Clerk, I want to create an invoice from a signed visit, so that services rendered are billed.

| Field | Value |
|-------|-------|
| Role | BillingClerk |
| Requirement | FR-BIL-002 |
| Business value | services rendered are billed |
| Acceptance criteria | AC-BIL-002-1, AC-BIL-002-2, AC-BIL-002-3, AC-BIL-002-4 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-VIS-004, US-BIL-001 |
| Sprint | S4 |
| Business rules | BR-BIL-02, BR-BIL-07 |
| Related test scenarios | TC-BIL-006, TC-BIL-007, TC-BIL-008, TC-BIL-009, TC-BIL-027 |

## US-BIL-003 — Discounts and tax

**Story:** As a Billing Clerk, I want to apply a discount and the configured tax to an invoice, so that totals are correct.

| Field | Value |
|-------|-------|
| Role | BillingClerk |
| Requirement | FR-BIL-003 |
| Business value | totals are correct |
| Acceptance criteria | AC-BIL-003-1, AC-BIL-003-2, AC-BIL-003-3, AC-BIL-003-4 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-BIL-002, US-SET-001 |
| Sprint | S4 |
| Business rules | BR-BIL-01, BR-BIL-03, BR-BIL-04 |
| Related test scenarios | TC-BIL-010, TC-BIL-011, TC-BIL-012, TC-BIL-013, TC-BIL-028 |

## US-BIL-004 — Record payment (cash / simulated card)

**Story:** As a Billing Clerk, I want to record cash and simulated card payments, so that the clinic knows what has been paid.

| Field | Value |
|-------|-------|
| Role | BillingClerk |
| Requirement | FR-BIL-004 |
| Business value | the clinic knows what has been paid |
| Acceptance criteria | AC-BIL-004-1, AC-BIL-004-2, AC-BIL-004-3, AC-BIL-004-4 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-BIL-002 |
| Sprint | S4 |
| Business rules | BR-BIL-05, BR-BIL-06, BR-BIL-09 |
| Related test scenarios | TC-BIL-014, TC-BIL-015, TC-BIL-016, TC-BIL-017, TC-BIL-029 |

## US-BIL-005 — Partial payments and outstanding balance

**Story:** As a Billing Clerk, I want to accept partial payments and see outstanding balances, so that unpaid amounts are tracked.

| Field | Value |
|-------|-------|
| Role | BillingClerk |
| Requirement | FR-BIL-005 |
| Business value | unpaid amounts are tracked |
| Acceptance criteria | AC-BIL-005-1, AC-BIL-005-2, AC-BIL-005-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-BIL-004 |
| Sprint | S4 |
| Business rules | BR-BIL-06, BR-BIL-07 |
| Related test scenarios | TC-BIL-018, TC-BIL-019, TC-BIL-020, TC-BIL-030 |

## US-BIL-006 — Refund with reason and approval

**Story:** As a Billing Clerk or Admin, I want to request a refund that an Admin approves, so that refunds are controlled.

| Field | Value |
|-------|-------|
| Role | BillingClerk, Admin |
| Requirement | FR-BIL-006 |
| Business value | refunds are controlled |
| Acceptance criteria | AC-BIL-006-1, AC-BIL-006-2, AC-BIL-006-3 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | US-BIL-004 |
| Sprint | S4 |
| Business rules | BR-BIL-08 |
| Related test scenarios | TC-BIL-021, TC-BIL-022, TC-BIL-023 |

## US-BIL-007 — Print invoice and receipt

**Story:** As a Billing Clerk, I want to print invoices and receipts, so that patients receive proof of charges and payment.

| Field | Value |
|-------|-------|
| Role | BillingClerk |
| Requirement | FR-BIL-007 |
| Business value | patients receive proof of charges and payment |
| Acceptance criteria | AC-BIL-007-1, AC-BIL-007-2 |
| Priority | P2 |
| Story points | 2 |
| Dependencies | US-BIL-002, US-BIL-004 |
| Sprint | S4 |
| Business rules | BR-BIL-07, BR-BIL-09 |
| Related test scenarios | TC-BIL-024, TC-BIL-025, TC-BIL-031 |

## US-INV-001 — Manage inventory items

**Story:** As a Pharmacist, I want to maintain medicine and supply items with unit, reorder level and a controlled flag, so that stock can be tracked.

| Field | Value |
|-------|-------|
| Role | Pharmacist |
| Requirement | FR-INV-001 |
| Business value | stock can be tracked |
| Acceptance criteria | AC-INV-001-1, AC-INV-001-2, AC-INV-001-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-AUT-002 |
| Sprint | S4 |
| Business rules | BR-INV-05, BR-INV-06 |
| Related test scenarios | TC-INV-001, TC-INV-002, TC-INV-003, TC-INV-019 |

## US-INV-002 — Batches and expiry

**Story:** As a Pharmacist, I want to record batches with batch number and expiry date, so that expired stock is never dispensed.

| Field | Value |
|-------|-------|
| Role | Pharmacist |
| Requirement | FR-INV-002 |
| Business value | expired stock is never dispensed |
| Acceptance criteria | AC-INV-002-1, AC-INV-002-2, AC-INV-002-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-INV-001 |
| Sprint | S4 |
| Business rules | BR-INV-02 |
| Related test scenarios | TC-INV-004, TC-INV-005, TC-INV-006 |

## US-INV-003 — Stock in and adjustment with reason

**Story:** As a Pharmacist, I want to add stock and adjust it with a reason, so that stock levels are accurate and explainable.

| Field | Value |
|-------|-------|
| Role | Pharmacist |
| Requirement | FR-INV-003 |
| Business value | stock levels are accurate and explainable |
| Acceptance criteria | AC-INV-003-1, AC-INV-003-2, AC-INV-003-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-INV-002 |
| Sprint | S4 |
| Business rules | BR-INV-01, BR-INV-04 |
| Related test scenarios | TC-INV-007, TC-INV-008, TC-INV-009 |

## US-INV-004 — Dispense against prescription

**Story:** As a Pharmacist, I want to dispense prescription lines from stock, so that the patient receives the prescribed medicine and stock stays correct.

| Field | Value |
|-------|-------|
| Role | Pharmacist |
| Requirement | FR-INV-004 |
| Business value | the patient receives the prescribed medicine and stock stays correct |
| Acceptance criteria | AC-INV-004-1, AC-INV-004-2, AC-INV-004-3, AC-INV-004-4, AC-INV-004-5 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-RX-001, US-INV-002 |
| Sprint | S4 |
| Business rules | BR-INV-01, BR-INV-02, BR-INV-03, BR-INV-06, BR-INV-07 |
| Related test scenarios | TC-INV-010, TC-INV-011, TC-INV-012, TC-INV-013, TC-INV-014, TC-INV-015, TC-INV-020 |

## US-INV-005 — Low-stock and near-expiry alerts

**Story:** As a Pharmacist, I want alerts for low stock and near-expiry batches, so that I can reorder or remove stock in time.

| Field | Value |
|-------|-------|
| Role | Pharmacist |
| Requirement | FR-INV-005 |
| Business value | I can reorder or remove stock in time |
| Acceptance criteria | AC-INV-005-1, AC-INV-005-2, AC-INV-005-3 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | US-INV-002 |
| Sprint | S4 |
| Business rules | BR-INV-05 |
| Related test scenarios | TC-INV-016, TC-INV-017, TC-INV-018 |

## US-RPT-001 — Role-based dashboards

**Story:** As a signed-in staff member (any role), I want a dashboard showing what matters for my role, so that I see my daily work at a glance.

| Field | Value |
|-------|-------|
| Role | All |
| Requirement | FR-RPT-001 |
| Business value | I see my daily work at a glance |
| Acceptance criteria | AC-RPT-001-1, AC-RPT-001-2, AC-RPT-001-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-APT-005, US-BIL-005, US-INV-005 |
| Sprint | S5 |
| Business rules | BR-RPT-01, BR-RPT-03, BR-RPT-04 |
| Related test scenarios | TC-RPT-001, TC-RPT-002, TC-RPT-012 |

## US-RPT-002 — Appointment and patient reports

**Story:** As a Admin or Receptionist, I want reports on appointments by status and patients registered, so that I can monitor clinic activity.

| Field | Value |
|-------|-------|
| Role | Admin, Reception |
| Requirement | FR-RPT-002 |
| Business value | I can monitor clinic activity |
| Acceptance criteria | AC-RPT-002-1, AC-RPT-002-2 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | US-APT-006, US-PAT-001 |
| Sprint | S5 |
| Business rules | BR-RPT-01, BR-RPT-04 |
| Related test scenarios | TC-RPT-003, TC-RPT-004, TC-RPT-013 |

## US-RPT-003 — Revenue and outstanding-invoice reports

**Story:** As a Admin or Billing Clerk, I want revenue reports by day, service and doctor and an outstanding-invoice report, so that I can monitor income and unpaid balances.

| Field | Value |
|-------|-------|
| Role | Admin, BillingClerk |
| Requirement | FR-RPT-003 |
| Business value | I can monitor income and unpaid balances |
| Acceptance criteria | AC-RPT-003-1, AC-RPT-003-2 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | US-BIL-005, US-BIL-006 |
| Sprint | S5 |
| Business rules | BR-RPT-01, BR-RPT-03 |
| Related test scenarios | TC-RPT-005, TC-RPT-006, TC-RPT-007, TC-RPT-014 |

## US-RPT-004 — Stock status and expiry report

**Story:** As a Pharmacist or Admin, I want a stock status and expiring-items report, so that I can plan purchasing.

| Field | Value |
|-------|-------|
| Role | Pharmacist, Admin |
| Requirement | FR-RPT-004 |
| Business value | I can plan purchasing |
| Acceptance criteria | AC-RPT-004-1 |
| Priority | P2 |
| Story points | 2 |
| Dependencies | US-INV-005 |
| Sprint | S5 |
| Business rules | BR-RPT-01, BR-RPT-03 |
| Related test scenarios | TC-RPT-008 |

## US-RPT-005 — CSV and print export (permission-gated, audited)

**Story:** As a Admin, I want to export reports as CSV or print them with a stated reason, so that reports can be shared when required.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-RPT-005 |
| Business value | reports can be shared when required |
| Acceptance criteria | AC-RPT-005-1, AC-RPT-005-2, AC-RPT-005-3 |
| Priority | P3 |
| Story points | 2 |
| Dependencies | US-RPT-002 |
| Sprint | S5 |
| Business rules | BR-RPT-02, BR-AUD-06 |
| Related test scenarios | TC-RPT-009, TC-RPT-010, TC-RPT-011, TC-RPT-015 |

## US-SET-001 — Clinic profile and operational settings

**Story:** As a Admin, I want to set clinic profile, working hours, tax rate, slot length and security parameters, so that the system matches how the clinic operates.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-SET-001 |
| Business value | the system matches how the clinic operates |
| Acceptance criteria | AC-SET-001-1, AC-SET-001-2, AC-SET-001-3 |
| Priority | P1 |
| Story points | 3 |
| Dependencies | US-AUT-002 |
| Sprint | S5 |
| Business rules | BR-SET-01 |
| Related test scenarios | TC-SET-001, TC-SET-002, TC-SET-003 |

## US-SET-002 — Enable/disable modules

**Story:** As a Admin, I want to enable or disable optional modules, so that the clinic uses only what it needs and a disabled module cannot affect others.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-SET-002 |
| Business value | the clinic uses only what it needs and a disabled module cannot affect others |
| Acceptance criteria | AC-SET-002-1, AC-SET-002-2 |
| Priority | P2 |
| Story points | 3 |
| Dependencies | TS-002, US-SET-001 |
| Sprint | S5 |
| Business rules | BR-SET-05 |
| Related test scenarios | TC-SET-004, TC-SET-005 |

## US-SET-003 — Encrypted local backup

**Story:** As a Admin, I want to create an encrypted backup with one click, so that data can be recovered after a failure.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-SET-003 |
| Business value | data can be recovered after a failure |
| Acceptance criteria | AC-SET-003-1, AC-SET-003-2, AC-SET-003-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-SET-005 |
| Sprint | S5 |
| Business rules | BR-SET-02 |
| Related test scenarios | TC-SET-006, TC-SET-007, TC-SET-008 |

## US-SET-004 — Restore from backup with verification

**Story:** As a Admin, I want to restore from a backup after verification, so that the clinic can recover from data loss.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-SET-004 |
| Business value | the clinic can recover from data loss |
| Acceptance criteria | AC-SET-004-1, AC-SET-004-2, AC-SET-004-3 |
| Priority | P1 |
| Story points | 5 |
| Dependencies | US-SET-003 |
| Sprint | S5 |
| Business rules | BR-SET-03 |
| Related test scenarios | TC-SET-009, TC-SET-010, TC-SET-011, TC-SET-012 |

## US-SET-005 — PHI encryption at rest

**Story:** As a the system, I want PHI columns encrypted with AES-256-GCM before storage, so that patient data is unreadable if the database file is copied.

| Field | Value |
|-------|-------|
| Role | System |
| Requirement | FR-SET-005 |
| Business value | patient data is unreadable if the database file is copied |
| Acceptance criteria | AC-SET-005-1, AC-SET-005-2, AC-SET-005-3 |
| Priority | P1 |
| Story points | 8 |
| Dependencies | ADR-003 (ID registry note), TS-002 |
| Sprint | S5 |
| Business rules | BR-SET-06 |
| Related test scenarios | TC-SET-013, TC-SET-014, TC-SET-015, TC-SET-016 |

## US-SET-006 — Retention settings

**Story:** As a Admin, I want to set record retention periods, so that the clinic can follow its retention policy.

| Field | Value |
|-------|-------|
| Role | Admin |
| Requirement | FR-SET-006 |
| Business value | the clinic can follow its retention policy |
| Acceptance criteria | AC-SET-006-1, AC-SET-006-2, AC-SET-006-3 |
| Priority | P2 |
| Story points | 2 |
| Dependencies | US-SET-001 |
| Sprint | S5 |
| Business rules | BR-SET-04 |
| Related test scenarios | TC-SET-017, TC-SET-018, TC-SET-019 |
