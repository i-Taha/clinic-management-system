# Requirements Traceability Matrix
Chain: User Story -> Requirement (FR) -> Acceptance Criteria -> Task -> Unit / API / UI test -> Test Case -> Execution Result -> Defect.
Status values: Planned / In progress / Passed / Failed / Blocked. Rows start as **Planned**; the Result/Defects/Status columns carry the REAL results of 2026-12-04 (Playwright junit 246 tests, vitest 1,253 tests, PERF-2), written by deliverables/03-traceability/tools/update-results.mjs. Status: Passed = every case of the story passed; In progress = some passed; Not run = none passed; Failed = a test failed. Task IDs are added by the Project Manager at sprint planning. AC IDs follow `AC-<MOD>-NNN-n` (-1 success, -2 negative, -3 boundary) and are reconciled with `specs/ba/acceptance-criteria.md` at Gate 2.
Generated from `specs/ba/id-registry.md`; every story has at least one test case (coverage check below).

## 1. Story coverage
| Story | Title | Pts | Pri | Sprint | FR | Acceptance criteria | Test cases | Unit | API | UI | Task | Result | Defects | Status |
|-------|-------|-----|-----|--------|----|---------------------|-----------|------|-----|----|------|--------|---------|--------|
| TS-001 | Repo, tooling, lint (naming rules), formatting, hooks | 5 | P1 | S0 | FR-TS-001 | AC-TS-001-1 .. AC-TS-001-3 | TC-TS-001, TC-TS-002, TC-TS-003, TC-TS-019, TC-TS-020 | - | - | - | TBD | 2026-12-04: 4 passed, 1 in part of 5 TCs | - | In progress |
| TS-002 | Module loader with fault-isolation boundary + dependency checks | 5 | P1 | S0 | FR-TS-002 | AC-TS-002-1 .. AC-TS-002-3 | TC-TS-004, TC-TS-005, TC-TS-021, TC-TS-022 | - | Y | - | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| TS-003 | One-click launcher, health endpoint, port auto-pick | 5 | P1 | S0 | FR-TS-003 | AC-TS-003-1 .. AC-TS-003-3 | TC-TS-006, TC-TS-007, TC-TS-008, TC-TS-023 | - | Y | Y | TBD | 2026-12-04: 2 passed, 1 in part, 1 manual of 4 TCs | - | In progress |
| TS-004 | Synthetic data generator and seed scripts | 3 | P1 | S0 | FR-TS-004 | AC-TS-004-1 .. AC-TS-004-2 | TC-TS-009, TC-TS-010 | Y | - | - | TBD | 2026-12-04: 2 passed of 2 TCs | - | Passed |
| TS-005 | CI skeleton (lint, build, tests, audit, secret scan) | 3 | P2 | S0 | FR-TS-005 | AC-TS-005-1 .. AC-TS-005-2 | TC-TS-011, TC-TS-012, TC-TS-024 | - | - | - | TBD | 2026-12-04: 1 passed, 2 in part of 3 TCs | - | In progress |
| TS-006 | UI shell and design system (tokens, layout, motion rules) | 5 | P1 | S0 | FR-TS-006 | AC-TS-006-1 .. AC-TS-006-3 | TC-TS-013, TC-TS-014, TC-TS-015, TC-TS-025 | - | - | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| TS-007 | Playwright framework base: POM base classes, DataProvider, data.json schema | 5 | P1 | S1 | FR-TS-007 | AC-TS-007-1 .. AC-TS-007-3 | TC-TS-016, TC-TS-017, TC-TS-018, TC-TS-026 | Y | - | - | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-AUT-001 | Login and logout | 3 | P1 | S1 | FR-AUT-001 | AC-AUT-001-1 .. AC-AUT-001-4 | TC-AUT-001, TC-AUT-002, TC-AUT-003, TC-AUT-004, TC-AUT-005, TC-AUT-029 | - | Y | Y | TBD | 2026-12-04: 6 passed of 6 TCs | BUG-004 (Verified) | Passed |
| US-AUT-002 | Role-based access control (server-side) | 5 | P1 | S1 | FR-AUT-002 | AC-AUT-002-1 .. AC-AUT-002-5 | TC-AUT-006, TC-AUT-007, TC-AUT-008, TC-AUT-009, TC-AUT-030, TC-AUT-031, TC-AUT-032 | - | Y | Y | TBD | 2026-12-04: 7 passed of 7 TCs | BUG-005 (Verified) | Passed |
| US-AUT-003 | User management (create, edit, deactivate, reset) | 5 | P1 | S1 | FR-AUT-003 | AC-AUT-003-1 .. AC-AUT-003-5 | TC-AUT-010, TC-AUT-011, TC-AUT-012, TC-AUT-013, TC-AUT-014, TC-AUT-015, TC-AUT-033 | - | Y | Y | TBD | 2026-12-04: 7 passed of 7 TCs | BUG-005 (Verified) | Passed |
| US-AUT-004 | Password policy and change password | 3 | P1 | S1 | FR-AUT-004 | AC-AUT-004-1 .. AC-AUT-004-5 | TC-AUT-016, TC-AUT-017, TC-AUT-018, TC-AUT-019, TC-AUT-020 | Y | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-AUT-005 | Lockout after failed attempts and inactivity logout | 3 | P1 | S1 | FR-AUT-005 | AC-AUT-005-1 .. AC-AUT-005-4 | TC-AUT-021, TC-AUT-022, TC-AUT-023, TC-AUT-024, TC-AUT-034 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-AUT-006 | Break-glass emergency access | 3 | P2 | S5 | FR-AUT-006 | AC-AUT-006-1 .. AC-AUT-006-4 | TC-AUT-025, TC-AUT-026, TC-AUT-027, TC-AUT-028, TC-AUT-035 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-AUD-001 | Record audit events for every PHI/auth action | 5 | P1 | S1 | FR-AUD-001 | AC-AUD-001-1 .. AC-AUD-001-5 | TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005, TC-AUD-015 | - | Y | - | TBD | 2026-12-04: 6 passed of 6 TCs | - | Passed |
| US-AUD-002 | Audit viewer with filters | 3 | P1 | S2 | FR-AUD-002 | AC-AUD-002-1 .. AC-AUD-002-4 | TC-AUD-006, TC-AUD-007, TC-AUD-008, TC-AUD-016 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-AUD-003 | Audit integrity verification (hash chain) | 3 | P1 | S5 | FR-AUD-003 | AC-AUD-003-1 .. AC-AUD-003-3 | TC-AUD-009, TC-AUD-010, TC-AUD-011 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-AUD-004 | Audit export (permission-gated, audited) | 2 | P2 | S5 | FR-AUD-004 | AC-AUD-004-1 .. AC-AUD-004-3 | TC-AUD-012, TC-AUD-013, TC-AUD-014 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-PAT-001 | Register patient | 5 | P1 | S2 | FR-PAT-001 | AC-PAT-001-1 .. AC-PAT-001-4 | TC-PAT-001, TC-PAT-002, TC-PAT-003, TC-PAT-004, TC-PAT-005 | Y | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | BUG-007 (Fixed) | Passed |
| US-PAT-002 | Search patients | 3 | P1 | S2 | FR-PAT-002 | AC-PAT-002-1 .. AC-PAT-002-5 | TC-PAT-006, TC-PAT-007, TC-PAT-008, TC-PAT-009, TC-PAT-028 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-PAT-003 | Edit patient with change history | 3 | P1 | S2 | FR-PAT-003 | AC-PAT-003-1 .. AC-PAT-003-3 | TC-PAT-010, TC-PAT-011, TC-PAT-012, TC-PAT-029, TC-PAT-030 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-PAT-004 | Duplicate patient detection | 3 | P1 | S2 | FR-PAT-004 | AC-PAT-004-1 .. AC-PAT-004-3 | TC-PAT-013, TC-PAT-014, TC-PAT-015, TC-PAT-031 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-PAT-005 | Allergies and chronic conditions | 3 | P1 | S2 | FR-PAT-005 | AC-PAT-005-1 .. AC-PAT-005-4 | TC-PAT-016, TC-PAT-017, TC-PAT-018, TC-PAT-019, TC-PAT-032, TC-PAT-033 | - | Y | Y | TBD | 2026-12-04: 6 passed of 6 TCs | - | Passed |
| US-PAT-006 | Deactivate/reactivate patient (soft) | 2 | P2 | S2 | FR-PAT-006 | AC-PAT-006-1 .. AC-PAT-006-4 | TC-PAT-020, TC-PAT-021, TC-PAT-022, TC-PAT-034, TC-PAT-035 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-PAT-007 | Privacy notice acknowledgment record | 2 | P1 | S2 | FR-PAT-007 | AC-PAT-007-1 .. AC-PAT-007-2 | TC-PAT-023, TC-PAT-024, TC-PAT-036 | - | - | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-PAT-008 | PHI masking by role | 3 | P1 | S2 | FR-PAT-008 | AC-PAT-008-1 .. AC-PAT-008-3 | TC-PAT-025, TC-PAT-026, TC-PAT-027, TC-PAT-037, TC-PAT-038 | - | Y | Y | TBD | 2026-12-04: 4 passed, 1 manual of 5 TCs | - | In progress |
| US-APT-001 | Doctor schedules and availability | 5 | P1 | S2 | FR-APT-001 | AC-APT-001-1 .. AC-APT-001-3 | TC-APT-001, TC-APT-002, TC-APT-003, TC-APT-004 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-APT-002 | Book appointment | 5 | P1 | S2 | FR-APT-002 | AC-APT-002-1 .. AC-APT-002-4 | TC-APT-005, TC-APT-006, TC-APT-007, TC-APT-008, TC-APT-023 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-APT-003 | Reschedule and cancel appointment | 3 | P1 | S2 | FR-APT-003 | AC-APT-003-1 .. AC-APT-003-3 | TC-APT-009, TC-APT-010, TC-APT-011, TC-APT-012, TC-APT-024 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-APT-004 | Conflict prevention | 3 | P1 | S2 | FR-APT-004 | AC-APT-004-1 .. AC-APT-004-3 | TC-APT-013, TC-APT-014, TC-APT-015, TC-APT-025 | - | Y | - | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-APT-005 | Walk-in check-in and daily queue | 5 | P1 | S3 | FR-APT-005 | AC-APT-005-1 .. AC-APT-005-4 | TC-APT-016, TC-APT-017, TC-APT-018, TC-APT-019, TC-APT-026 | - | Y | Y | TBD | 2026-12-04: 4 passed, 1 in part of 5 TCs | - | In progress |
| US-APT-006 | Status flow and no-show marking | 2 | P2 | S3 | FR-APT-006 | AC-APT-006-1 .. AC-APT-006-4 (4 criteria, 3 cases: -1 by 020, -2 by 021, -3 and -4 by 022) | TC-APT-020, TC-APT-021, TC-APT-022 | Y | Y | - | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-VIS-001 | Start visit and record vitals | 5 | P1 | S3 | FR-VIS-001 | AC-VIS-001-1 .. AC-VIS-001-3 | TC-VIS-001, TC-VIS-002, TC-VIS-003, TC-VIS-004 | Y | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-VIS-002 | Diagnosis using local ICD-10 subset | 3 | P1 | S3 | FR-VIS-002 | AC-VIS-002-1 .. AC-VIS-002-3 | TC-VIS-005, TC-VIS-006, TC-VIS-007 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-VIS-003 | Clinical notes | 3 | P1 | S3 | FR-VIS-003 | AC-VIS-003-1 .. AC-VIS-003-3 | TC-VIS-008, TC-VIS-009, TC-VIS-010, TC-VIS-019, TC-VIS-020 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-VIS-004 | Sign and lock note | 3 | P1 | S3 | FR-VIS-004 | AC-VIS-004-1 .. AC-VIS-004-3 | TC-VIS-011, TC-VIS-012, TC-VIS-013, TC-VIS-021 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | BUG-006 (Verified) | Passed |
| US-VIS-005 | Addendum to signed note | 3 | P1 | S3 | FR-VIS-005 | AC-VIS-005-1 .. AC-VIS-005-3 | TC-VIS-014, TC-VIS-015, TC-VIS-016, TC-VIS-022 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-VIS-006 | Patient visit history view | 2 | P2 | S3 | FR-VIS-006 | AC-VIS-006-1 .. AC-VIS-006-2 | TC-VIS-017, TC-VIS-018, TC-VIS-023 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-RX-001 | Create prescription | 5 | P1 | S3 | FR-RX-001 | AC-RX-001-1 .. AC-RX-001-4 | TC-RX-001, TC-RX-002, TC-RX-003, TC-RX-004, TC-RX-016 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-RX-002 | Allergy and duplicate-therapy warning (advisory) | 3 | P1 | S3 | FR-RX-002 | AC-RX-002-1 .. AC-RX-002-3 | TC-RX-005, TC-RX-006, TC-RX-007, TC-RX-008 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-RX-003 | Print prescription | 2 | P2 | S3 | FR-RX-003 | AC-RX-003-1 .. AC-RX-003-2 | TC-RX-009, TC-RX-010, TC-RX-017 | - | - | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-RX-004 | Create lab order | 3 | P2 | S3 | FR-RX-004 | AC-RX-004-1 .. AC-RX-004-2 | TC-RX-011, TC-RX-012 | - | Y | Y | TBD | 2026-12-04: 2 passed of 2 TCs | - | Passed |
| US-RX-005 | Enter lab result | 3 | P2 | S3 | FR-RX-005 | AC-RX-005-1 .. AC-RX-005-3 | TC-RX-013, TC-RX-014, TC-RX-015, TC-RX-018 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-BIL-001 | Service and price catalogue | 3 | P1 | S4 | FR-BIL-001 | AC-BIL-001-1 .. AC-BIL-001-4 | TC-BIL-001, TC-BIL-002, TC-BIL-003, TC-BIL-004, TC-BIL-005, TC-BIL-026 | - | Y | Y | TBD | 2026-12-04: 6 passed of 6 TCs | - | Passed |
| US-BIL-002 | Create invoice from visit | 5 | P1 | S4 | FR-BIL-002 | AC-BIL-002-1 .. AC-BIL-002-4 | TC-BIL-006, TC-BIL-007, TC-BIL-008, TC-BIL-009, TC-BIL-027 | - | Y | Y | TBD | 2026-12-04: 4 passed, 1 in part of 5 TCs | - | In progress |
| US-BIL-003 | Discounts and tax | 3 | P1 | S4 | FR-BIL-003 | AC-BIL-003-1 .. AC-BIL-003-4 | TC-BIL-010, TC-BIL-011, TC-BIL-012, TC-BIL-013, TC-BIL-028 | Y | Y | - | TBD | 2026-12-04: 4 passed, 1 in part of 5 TCs | - | In progress |
| US-BIL-004 | Record payment (cash / simulated card) | 5 | P1 | S4 | FR-BIL-004 | AC-BIL-004-1 .. AC-BIL-004-4 | TC-BIL-014, TC-BIL-015, TC-BIL-016, TC-BIL-017, TC-BIL-029 | - | Y | Y | TBD | 2026-12-04: 5 passed of 5 TCs | - | Passed |
| US-BIL-005 | Partial payments and outstanding balance | 3 | P1 | S4 | FR-BIL-005 | AC-BIL-005-1 .. AC-BIL-005-3 | TC-BIL-018, TC-BIL-019, TC-BIL-020, TC-BIL-030 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-BIL-006 | Refund with reason and approval | 3 | P2 | S4 | FR-BIL-006 | AC-BIL-006-1 .. AC-BIL-006-3 | TC-BIL-021, TC-BIL-022, TC-BIL-023 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-BIL-007 | Print invoice and receipt | 2 | P2 | S4 | FR-BIL-007 | AC-BIL-007-1 .. AC-BIL-007-2 | TC-BIL-024, TC-BIL-025, TC-BIL-031 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-INV-001 | Manage inventory items | 3 | P1 | S4 | FR-INV-001 | AC-INV-001-1 .. AC-INV-001-3 | TC-INV-001, TC-INV-002, TC-INV-003, TC-INV-019 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-INV-002 | Batches and expiry | 3 | P1 | S4 | FR-INV-002 | AC-INV-002-1 .. AC-INV-002-3 | TC-INV-004, TC-INV-005, TC-INV-006 | Y | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-INV-003 | Stock in and adjustment with reason | 3 | P1 | S4 | FR-INV-003 | AC-INV-003-1 .. AC-INV-003-3 | TC-INV-007, TC-INV-008, TC-INV-009 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-INV-004 | Dispense against prescription | 5 | P1 | S4 | FR-INV-004 | AC-INV-004-1 .. AC-INV-004-5 | TC-INV-010, TC-INV-011, TC-INV-012, TC-INV-013, TC-INV-014, TC-INV-015, TC-INV-020 | - | Y | Y | TBD | 2026-12-04: 7 passed of 7 TCs | - | Passed |
| US-INV-005 | Low-stock and near-expiry alerts | 3 | P2 | S4 | FR-INV-005 | AC-INV-005-1 .. AC-INV-005-3 | TC-INV-016, TC-INV-017, TC-INV-018 | - | - | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-RPT-001 | Role-based dashboards | 5 | P1 | S5 | FR-RPT-001 | AC-RPT-001-1 .. AC-RPT-001-3 | TC-RPT-001, TC-RPT-002, TC-RPT-012 | - | Y | Y | TBD | 2026-12-04: 2 passed, 1 covered by PERF-2 of 3 TCs | - | In progress |
| US-RPT-002 | Appointment and patient reports | 3 | P2 | S5 | FR-RPT-002 | AC-RPT-002-1 .. AC-RPT-002-2 | TC-RPT-003, TC-RPT-004, TC-RPT-013 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-RPT-003 | Revenue and outstanding-invoice reports | 3 | P2 | S5 | FR-RPT-003 | AC-RPT-003-1 .. AC-RPT-003-2 | TC-RPT-005, TC-RPT-006, TC-RPT-007, TC-RPT-014 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-RPT-004 | Stock status and expiry report | 2 | P2 | S5 | FR-RPT-004 | AC-RPT-004-1 | TC-RPT-008 | - | - | Y | TBD | 2026-12-04: 1 passed of 1 TCs | - | Passed |
| US-RPT-005 | CSV and print export (permission-gated, audited) | 2 | P3 | S5 | FR-RPT-005 | AC-RPT-005-1 .. AC-RPT-005-3 | TC-RPT-009, TC-RPT-010, TC-RPT-011, TC-RPT-015 | - | Y | - | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-SET-001 | Clinic profile and operational settings | 3 | P1 | S5 | FR-SET-001 | AC-SET-001-1 .. AC-SET-001-3 | TC-SET-001, TC-SET-002, TC-SET-003 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-SET-002 | Enable/disable modules | 3 | P2 | S5 | FR-SET-002 | AC-SET-002-1 .. AC-SET-002-2 | TC-SET-004, TC-SET-005 | - | Y | Y | TBD | 2026-12-04: 2 passed of 2 TCs | - | Passed |
| US-SET-003 | Encrypted local backup | 5 | P1 | S5 | FR-SET-003 | AC-SET-003-1 .. AC-SET-003-3 | TC-SET-006, TC-SET-007, TC-SET-008 | - | Y | Y | TBD | 2026-12-04: 3 passed of 3 TCs | - | Passed |
| US-SET-004 | Restore from backup with verification | 5 | P1 | S5 | FR-SET-004 | AC-SET-004-1 .. AC-SET-004-3 | TC-SET-009, TC-SET-010, TC-SET-011, TC-SET-012 | - | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-SET-005 | PHI encryption at rest | 8 | P1 | S5 | FR-SET-005 | AC-SET-005-1 .. AC-SET-005-3 | TC-SET-013, TC-SET-014, TC-SET-015, TC-SET-016 | Y | Y | Y | TBD | 2026-12-04: 4 passed of 4 TCs | - | Passed |
| US-SET-006 | Retention settings | 2 | P2 | S5 | FR-SET-006 | AC-SET-006-1 .. AC-SET-006-3 | TC-SET-017, TC-SET-018, TC-SET-019 | - | Y | Y | TBD | 2026-12-04: 2 passed, 1 in part of 3 TCs | - | In progress |

Stories: 65 · Stories with >= 1 test case: 65 · Coverage: 100%
Total test cases (story-linked + cross-cutting): 303

## 2. Cross-cutting coverage

| Area | Guardrail / NFR | Test cases |
|------|-----------------|-----------|
| SEC | G-01..G-19, OWASP ASVS L2 | TC-SEC-001, TC-SEC-002, TC-SEC-003, TC-SEC-004, TC-SEC-005, TC-SEC-006, TC-SEC-007, TC-SEC-008, TC-SEC-009, TC-SEC-010, TC-SEC-011, TC-SEC-012, TC-SEC-013, TC-SEC-014 |
| ACC | G-24, WCAG 2.1 AA | TC-ACC-000, TC-ACC-001, TC-ACC-002, TC-ACC-003, TC-ACC-004, TC-ACC-005, TC-ACC-006, TC-ACC-007 |
| ISO | Architecture rule 4 (modularity) | TC-ISO-001, TC-ISO-002, TC-ISO-003, TC-ISO-004, TC-ISO-005 |
| DEP | One-click run, deployment guide | TC-DEP-001, TC-DEP-002, TC-DEP-003, TC-DEP-004 |
| PRF | Performance budget 2.3 | TC-PRF-001, TC-PRF-002, TC-PRF-003, TC-PRF-004, TC-PRF-005 |

## 3. Guardrail to test mapping

| Guardrail | Verified by |
|-----------|-------------|
| G-01 synthetic data only | TC-TS (generator), seed review |
| G-02 PHI encrypted at rest | US-SET-005 cases |
| G-03 PHI masking | US-PAT-008 cases |
| G-04 export permission + audit | US-AUD-004, US-RPT-005 cases |
| G-05 encrypted backups | US-SET-003/004 cases |
| G-06 no PHI in logs | TC-SEC log case |
| G-07 no hard delete | US-PAT-006 no-hard-delete case |
| G-08 signed notes immutable | US-VIS-004/005 cases |
| G-09 advisory warnings | US-RX-002 cases |
| G-10 expired stock blocked | US-INV-004, US-INV-002 cases |
| G-11 implausible data rejected | US-PAT-001, US-VIS-001 boundary cases |
| G-13 server-side RBAC | US-AUT-002, TC-SEC deny-by-default |
| G-14 PHI access audited | US-AUD-001 cases |
| G-15 break-glass | US-AUT-006 cases |
| G-16 localhost binding | TC-SEC bind case |
| G-18 dependency scan | TC-SEC audit case |
| G-19 secret scan | US TS-005 secret scan case |
| G-24 accessibility | TC-ACC cases |
