# Test scenarios by module (M1 to M10)

A scenario is a testable behaviour of the product. Each scenario is a user story of the module and is realised by the test cases (TC) whose "Story / Req" column names that story in `testing/test-cases/tc-*.md`. Scenario IDs (`SC-M<module>-nn`) are local to this document. The grouping is done by script from the case files; the extra scenario in M9 is a cross-reference to cases that already belong to other modules.

## Scenario count per module

| Module | Scenarios | Test cases listed |
|---|---|---|
| M1 Authentication & Users | 6 | 28 |
| M2 Patients | 8 | 27 |
| M3 Appointments | 6 | 22 |
| M4 Clinical Visits | 6 | 18 |
| M5 Prescriptions & Lab orders | 5 | 15 |
| M6 Billing & Invoicing | 7 | 25 |
| M7 Inventory / Pharmacy | 5 | 18 |
| M8 Reports & Dashboard | 5 | 11 |
| M9 Audit & Compliance | 5 | 17 |
| M10 Settings & Backup | 6 | 18 |
| **Total** | 59 | 199 |

196 of the 249 cases belong to the stories of M1..M10 (the cross-reference scenario repeats 3 of them). The remaining 53 cases are technical-story or cross-cutting and are listed at the end.

## M1 Authentication & Users (AUT)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M1-01 | Login and logout | Story US-AUT-001 | TC-AUT-001, TC-AUT-002, TC-AUT-003, TC-AUT-004, TC-AUT-005 | 2 positive, 2 negative, 1 boundary |
| SC-M1-02 | Role-based access control (server-side) | Story US-AUT-002 | TC-AUT-006, TC-AUT-007, TC-AUT-008, TC-AUT-009 | 1 positive, 2 negative, 1 security |
| SC-M1-03 | User management (create, edit, deactivate, reset) | Story US-AUT-003 | TC-AUT-010, TC-AUT-011, TC-AUT-012, TC-AUT-013, TC-AUT-014, TC-AUT-015 | 3 positive, 2 negative, 1 boundary |
| SC-M1-04 | Password policy and change password | Story US-AUT-004 | TC-AUT-016, TC-AUT-017, TC-AUT-018, TC-AUT-019, TC-AUT-020 | 1 positive, 2 negative, 1 boundary, 1 security |
| SC-M1-05 | Lockout after failed attempts and inactivity logout | Story US-AUT-005 | TC-AUT-021, TC-AUT-022, TC-AUT-023, TC-AUT-024 | 2 positive, 1 negative, 1 boundary |
| SC-M1-06 | Break-glass emergency access | Story US-AUT-006 | TC-AUT-025, TC-AUT-026, TC-AUT-027, TC-AUT-028 | 2 positive, 2 negative |

## M2 Patients (PAT)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M2-01 | Register patient | Story US-PAT-001 | TC-PAT-001, TC-PAT-002, TC-PAT-003, TC-PAT-004, TC-PAT-005 | 2 positive, 2 negative, 1 boundary |
| SC-M2-02 | Search patients | Story US-PAT-002 | TC-PAT-006, TC-PAT-007, TC-PAT-008, TC-PAT-009 | 1 positive, 1 negative, 1 boundary, 1 security |
| SC-M2-03 | Edit patient with change history | Story US-PAT-003 | TC-PAT-010, TC-PAT-011, TC-PAT-012 | 1 positive, 2 negative |
| SC-M2-04 | Duplicate patient detection | Story US-PAT-004 | TC-PAT-013, TC-PAT-014, TC-PAT-015 | 2 positive, 1 negative |
| SC-M2-05 | Allergies and chronic conditions | Story US-PAT-005 | TC-PAT-016, TC-PAT-017, TC-PAT-018, TC-PAT-019 | 2 positive, 1 negative, 1 boundary |
| SC-M2-06 | Deactivate/reactivate patient (soft) | Story US-PAT-006 | TC-PAT-020, TC-PAT-021, TC-PAT-022 | 1 positive, 2 negative |
| SC-M2-07 | Privacy notice acknowledgment record | Story US-PAT-007 | TC-PAT-023, TC-PAT-024 | 1 positive, 1 negative |
| SC-M2-08 | PHI masking by role | Story US-PAT-008 | TC-PAT-025, TC-PAT-026, TC-PAT-027 | 2 positive, 1 negative |

## M3 Appointments (APT)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M3-01 | Doctor schedules and availability | Story US-APT-001 | TC-APT-001, TC-APT-002, TC-APT-003, TC-APT-004 | 2 positive, 1 negative, 1 boundary |
| SC-M3-02 | Book appointment | Story US-APT-002 | TC-APT-005, TC-APT-006, TC-APT-007, TC-APT-008 | 1 positive, 2 negative, 1 boundary |
| SC-M3-03 | Reschedule and cancel appointment | Story US-APT-003 | TC-APT-009, TC-APT-010, TC-APT-011, TC-APT-012 | 2 positive, 2 negative |
| SC-M3-04 | Conflict prevention | Story US-APT-004 | TC-APT-013, TC-APT-014, TC-APT-015 | 2 negative, 1 security |
| SC-M3-05 | Walk-in check-in and daily queue | Story US-APT-005 | TC-APT-016, TC-APT-017, TC-APT-018, TC-APT-019 | 3 positive, 1 negative |
| SC-M3-06 | Status flow and no-show marking | Story US-APT-006 | TC-APT-020, TC-APT-021, TC-APT-022 | 2 positive, 1 negative |

## M4 Clinical Visits (VIS)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M4-01 | Start visit and record vitals | Story US-VIS-001 | TC-VIS-001, TC-VIS-002, TC-VIS-003, TC-VIS-004 | 1 positive, 2 negative, 1 boundary |
| SC-M4-02 | Diagnosis using local ICD-10 subset | Story US-VIS-002 | TC-VIS-005, TC-VIS-006, TC-VIS-007 | 2 positive, 1 negative |
| SC-M4-03 | Clinical notes | Story US-VIS-003 | TC-VIS-008, TC-VIS-009, TC-VIS-010 | 1 positive, 1 negative, 1 boundary |
| SC-M4-04 | Sign and lock note | Story US-VIS-004 | TC-VIS-011, TC-VIS-012, TC-VIS-013 | 1 positive, 2 negative |
| SC-M4-05 | Addendum to signed note | Story US-VIS-005 | TC-VIS-014, TC-VIS-015, TC-VIS-016 | 1 positive, 2 negative |
| SC-M4-06 | Patient visit history view | Story US-VIS-006 | TC-VIS-017, TC-VIS-018 | 1 positive, 1 negative |

## M5 Prescriptions & Lab orders (RX)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M5-01 | Create prescription | Story US-RX-001 | TC-RX-001, TC-RX-002, TC-RX-003, TC-RX-004 | 1 positive, 2 negative, 1 boundary |
| SC-M5-02 | Allergy and duplicate-therapy warning (advisory) | Story US-RX-002 | TC-RX-005, TC-RX-006, TC-RX-007, TC-RX-008 | 3 positive, 1 negative |
| SC-M5-03 | Print prescription | Story US-RX-003 | TC-RX-009, TC-RX-010 | 2 positive |
| SC-M5-04 | Create lab order | Story US-RX-004 | TC-RX-011, TC-RX-012 | 1 positive, 1 negative |
| SC-M5-05 | Enter lab result | Story US-RX-005 | TC-RX-013, TC-RX-014, TC-RX-015 | 1 positive, 1 negative, 1 boundary |

## M6 Billing & Invoicing (BIL)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M6-01 | Service and price catalogue | Story US-BIL-001 | TC-BIL-001, TC-BIL-002, TC-BIL-003, TC-BIL-004, TC-BIL-005 | 1 positive, 3 negative, 1 boundary |
| SC-M6-02 | Create invoice from visit | Story US-BIL-002 | TC-BIL-006, TC-BIL-007, TC-BIL-008, TC-BIL-009 | 2 positive, 2 negative |
| SC-M6-03 | Discounts and tax | Story US-BIL-003 | TC-BIL-010, TC-BIL-011, TC-BIL-012, TC-BIL-013 | 2 positive, 2 boundary |
| SC-M6-04 | Record payment (cash / simulated card) | Story US-BIL-004 | TC-BIL-014, TC-BIL-015, TC-BIL-016, TC-BIL-017 | 2 positive, 2 negative |
| SC-M6-05 | Partial payments and outstanding balance | Story US-BIL-005 | TC-BIL-018, TC-BIL-019, TC-BIL-020 | 2 positive, 1 boundary |
| SC-M6-06 | Refund with reason and approval | Story US-BIL-006 | TC-BIL-021, TC-BIL-022, TC-BIL-023 | 1 positive, 2 negative |
| SC-M6-07 | Print invoice and receipt | Story US-BIL-007 | TC-BIL-024, TC-BIL-025 | 1 positive, 1 negative |

## M7 Inventory / Pharmacy (INV)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M7-01 | Manage inventory items | Story US-INV-001 | TC-INV-001, TC-INV-002, TC-INV-003 | 1 positive, 1 negative, 1 boundary |
| SC-M7-02 | Batches and expiry | Story US-INV-002 | TC-INV-004, TC-INV-005, TC-INV-006 | 1 positive, 1 negative, 1 boundary |
| SC-M7-03 | Stock in and adjustment with reason | Story US-INV-003 | TC-INV-007, TC-INV-008, TC-INV-009 | 2 positive, 1 negative |
| SC-M7-04 | Dispense against prescription | Story US-INV-004 | TC-INV-010, TC-INV-011, TC-INV-012, TC-INV-013, TC-INV-014, TC-INV-015 | 1 positive, 3 negative, 1 boundary, 1 security |
| SC-M7-05 | Low-stock and near-expiry alerts | Story US-INV-005 | TC-INV-016, TC-INV-017, TC-INV-018 | 2 positive, 1 negative |

## M8 Reports & Dashboard (RPT)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M8-01 | Role-based dashboards | Story US-RPT-001 | TC-RPT-001, TC-RPT-002 | 1 positive, 1 negative |
| SC-M8-02 | Appointment and patient reports | Story US-RPT-002 | TC-RPT-003, TC-RPT-004 | 1 positive, 1 boundary |
| SC-M8-03 | Revenue and outstanding-invoice reports | Story US-RPT-003 | TC-RPT-005, TC-RPT-006, TC-RPT-007 | 2 positive, 1 negative |
| SC-M8-04 | Stock status and expiry report | Story US-RPT-004 | TC-RPT-008 | 1 positive |
| SC-M8-05 | CSV and print export (permission-gated, audited) | Story US-RPT-005 | TC-RPT-009, TC-RPT-010, TC-RPT-011 | 1 positive, 1 negative, 1 security |

## M9 Audit & Compliance (AUD)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M9-01 | Record audit events for every PHI/auth action | Story US-AUD-001 | TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005 | 3 positive, 1 negative, 1 security |
| SC-M9-02 | Audit viewer with filters | Story US-AUD-002 | TC-AUD-006, TC-AUD-007, TC-AUD-008 | 1 positive, 1 negative, 1 boundary |
| SC-M9-03 | Audit integrity verification (hash chain) | Story US-AUD-003 | TC-AUD-009, TC-AUD-010, TC-AUD-011 | 1 positive, 1 negative, 1 boundary |
| SC-M9-04 | Audit export (permission-gated, audited) | Story US-AUD-004 | TC-AUD-012, TC-AUD-013, TC-AUD-014 | 1 positive, 2 negative |
| SC-M9-05 | Audit events raised by actions in other modules (allergy change, PHI reveal, report export) | Cross-reference (cases of other modules) | TC-PAT-019, TC-PAT-026, TC-RPT-009 | 3 positive |

## M10 Settings & Backup (SET)

| Scenario | Behaviour verified | Origin | Test case IDs | Type mix |
|---|---|---|---|---|
| SC-M10-01 | Clinic profile and operational settings | Story US-SET-001 | TC-SET-001, TC-SET-002, TC-SET-003 | 1 positive, 1 negative, 1 boundary |
| SC-M10-02 | Enable/disable modules | Story US-SET-002 | TC-SET-004, TC-SET-005 | 1 positive, 1 negative |
| SC-M10-03 | Encrypted local backup | Story US-SET-003 | TC-SET-006, TC-SET-007, TC-SET-008 | 1 positive, 1 negative, 1 security |
| SC-M10-04 | Restore from backup with verification | Story US-SET-004 | TC-SET-009, TC-SET-010, TC-SET-011, TC-SET-012 | 2 positive, 2 negative |
| SC-M10-05 | PHI encryption at rest | Story US-SET-005 | TC-SET-013, TC-SET-014, TC-SET-015, TC-SET-016 | 2 positive, 1 negative, 1 security |
| SC-M10-06 | Retention settings | Story US-SET-006 | TC-SET-017, TC-SET-018 | 1 positive, 1 boundary |

## Technical stories and cross-cutting scenarios

| Group | Behaviour | Test case IDs | Type mix |
|---|---|---|---|
| Technical story TS-001 | Repo, tooling, lint (naming rules), formatting, hooks | TC-TS-001, TC-TS-002, TC-TS-003 | 1 positive, 2 negative |
| Technical story TS-002 | Module loader with fault-isolation boundary + dependency checks | TC-TS-004, TC-TS-005 | 1 positive, 1 negative |
| Technical story TS-003 | One-click launcher, health endpoint, port auto-pick | TC-TS-006, TC-TS-007, TC-TS-008 | 2 positive, 1 negative |
| Technical story TS-004 | Synthetic data generator and seed scripts | TC-TS-009, TC-TS-010 | 1 positive, 1 negative |
| Technical story TS-005 | CI skeleton (lint, build, tests, audit, secret scan) | TC-TS-011, TC-TS-012 | 1 positive, 1 security |
| Technical story TS-006 | UI shell and design system (tokens, layout, motion rules) | TC-TS-013, TC-TS-014, TC-TS-015 | 3 positive |
| Technical story TS-007 | Playwright framework base: POM base classes, DataProvider, data.json schema | TC-TS-016, TC-TS-017, TC-TS-018 | 1 positive, 2 negative |
| Security (cross-cutting) | CSRF token required on state-changing requ...; Deny-by-default: every route in route tabl...; Dependency audit has no high/critical (G-18); Errors expose no stack traces or SQL ... | TC-SEC-001, TC-SEC-002, TC-SEC-003, TC-SEC-004, TC-SEC-005, TC-SEC-006, TC-SEC-007, TC-SEC-008, TC-SEC-009, TC-SEC-010, TC-SEC-011, TC-SEC-012, TC-SEC-013, TC-SEC-014 | 14 security |
| Accessibility (cross-cutting) | Color contrast meets WCAG 2.1 AA; Form errors are announced (aria-live) and...; Full keyboard navigation of login and pati...; Zoom to 200% without loss of function ... | TC-ACC-001, TC-ACC-002, TC-ACC-003, TC-ACC-004, TC-ACC-005, TC-ACC-006, TC-ACC-007 | 7 a11y |
| Module isolation | Contract test fails when a module public i...; Disabling one module leaves all others wor...; Frontend error boundary isolates a crashin...; No circular dependencies between modules ... | TC-ISO-001, TC-ISO-002, TC-ISO-003, TC-ISO-004, TC-ISO-005 | 3 positive, 2 negative |
| Deployment | Local deployment guide commands work as wr...; backup-clinic.bat creates encrypted backup; setup-clinic.bat on a fresh checkout; start-clinic.bat opens the browser on login ... | TC-DEP-001, TC-DEP-002, TC-DEP-003, TC-DEP-004 | 4 positive |
| Performance | 30-minute soak shows no memory growth trend; Cold start under target; Idle and loaded memory under target; JMeter login/search/booking/invoice at 25... ... | TC-PRF-001, TC-PRF-002, TC-PRF-003, TC-PRF-004, TC-PRF-005 | 5 positive |
