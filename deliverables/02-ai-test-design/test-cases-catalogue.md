# Test case catalogue

Index of the **249 clinic test cases** in `testing/test-cases/tc-*.md` (13 files). Rows were parsed by script from the case tables; full steps, data references and expected results stay in the source files.

## 1. Totals

### By module and type, with priority

| Module / group | Cases | Positive | Negative | Boundary | Security | A11y | P1 | P2 | P3 |
|---|---|---|---|---|---|---|---|---|---|
| M1 AUT | 28 | 11 | 11 | 4 | 2 | 0 | 20 | 8 | 0 |
| M2 PAT | 27 | 12 | 11 | 3 | 1 | 0 | 19 | 8 | 0 |
| M3 APT | 22 | 10 | 9 | 2 | 1 | 0 | 15 | 7 | 0 |
| M4 VIS | 18 | 7 | 9 | 2 | 0 | 0 | 13 | 5 | 0 |
| M5 RX | 15 | 8 | 5 | 2 | 0 | 0 | 5 | 10 | 0 |
| M6 BIL | 25 | 11 | 10 | 4 | 0 | 0 | 15 | 10 | 0 |
| M7 INV | 18 | 7 | 7 | 3 | 1 | 0 | 13 | 5 | 0 |
| M8 RPT | 11 | 6 | 3 | 1 | 1 | 0 | 2 | 7 | 2 |
| M9 AUD | 14 | 6 | 5 | 2 | 1 | 0 | 9 | 5 | 0 |
| M10 SET | 18 | 8 | 6 | 2 | 2 | 0 | 12 | 6 | 0 |
| TS (Technical stories) | 18 | 10 | 7 | 0 | 1 | 0 | 13 | 5 | 0 |
| SEC (Security (cross-cutting)) | 14 | 0 | 0 | 0 | 14 | 0 | 13 | 1 | 0 |
| ACC (Accessibility (cross-cutting)) | 7 | 0 | 0 | 0 | 0 | 7 | 4 | 3 | 0 |
| ISO (Module isolation) | 5 | 3 | 2 | 0 | 0 | 0 | 5 | 0 | 0 |
| DEP (Deployment) | 4 | 4 | 0 | 0 | 0 | 0 | 2 | 2 | 0 |
| PRF (Performance) | 5 | 5 | 0 | 0 | 0 | 0 | 4 | 1 | 0 |
| **Total** | 249 | 108 | 85 | 25 | 24 | 7 | 164 | 83 | 2 |

### By automation status

| Module / group | Cases | Automated (Playwright title has the TC ID) | Not in Playwright, Unit/API file mentions the ID | Not automated |
|---|---|---|---|---|
| M1 AUT | 28 | 21 | 2 | 5 |
| M2 PAT | 27 | 16 | 9 | 2 |
| M3 APT | 22 | 8 | 5 | 9 |
| M4 VIS | 18 | 11 | 6 | 1 |
| M5 RX | 15 | 10 | 5 | 0 |
| M6 BIL | 25 | 16 | 6 | 3 |
| M7 INV | 18 | 13 | 3 | 2 |
| M8 RPT | 11 | 5 | 5 | 1 |
| M9 AUD | 14 | 8 | 3 | 3 |
| M10 SET | 18 | 7 | 1 | 10 |
| TS (Technical stories) | 18 | 0 | 0 | 18 |
| SEC (Security (cross-cutting)) | 14 | 0 | 0 | 14 |
| ACC (Accessibility (cross-cutting)) | 7 | 2 | 0 | 5 |
| ISO (Module isolation) | 5 | 0 | 0 | 5 |
| DEP (Deployment) | 4 | 0 | 0 | 4 |
| PRF (Performance) | 5 | 0 | 0 | 5 |
| **Total** | 249 | 117 | 45 | 87 |

"Automated (Playwright)" means a `test(...)` title in `testing/automation/tests/**/*.spec.ts` contains the TC ID. The next column means the ID appears in a Vitest file under `src/` (a file-level mention, not proof of full coverage). The planned target (UI, API, Unit, Static, Script, Manual, JMeter, NBomber) is the "Target" column below.

### By last recorded result

| Result | Cases |
|---|---|
| Not run | 132 |
| Passed | 114 |
| Skipped | 1 |
| Passed in part | 1 |
| Defect-linked | 1 |

Results are those written in the case files (E2E-1 Playwright run of 2026-11-15, UI suite only).

## 2. Cases by module

### M1 AUT (28)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-AUT-001 | Valid login lands on the role home for every demo role | Pos | P1 | UI | Automated (Playwright): auth.spec.ts | Passed |
| TC-AUT-002 | Wrong password shows generic error | Neg | P1 | UI+API | Automated (Playwright): auth.spec.ts | Passed |
| TC-AUT-003 | Unknown username shows the same generic error (no user enumeration) | Neg | P1 | API | Automated (Playwright): auth.spec.ts | Passed |
| TC-AUT-004 | Logout ends the session | Pos | P1 | UI+API | Automated (Playwright): auth.spec.ts | Passed |
| TC-AUT-005 | Empty username or password shows field validation | Bnd | P2 | UI | Automated (Playwright): auth.spec.ts | Passed |
| TC-AUT-006 | Each role sees only permitted navigation items | Pos | P1 | UI | Automated (Playwright): rbac.spec.ts | Passed |
| TC-AUT-007 | Receptionist calling user-management API gets 403 | Neg | P1 | API | Automated (Playwright): rbac.spec.ts | Passed |
| TC-AUT-008 | Direct URL to a forbidden page shows access denied | Neg | P1 | UI | Automated (Playwright): rbac.spec.ts | Passed in part |
| TC-AUT-009 | Unauthenticated API call returns 401 on every protected endpoint (deny by default) | Sec | P1 | API | Automated (Playwright): rbac.spec.ts | Passed |
| TC-AUT-010 | Admin creates a user | Pos | P1 | UI+API | Automated (Playwright): users.spec.ts | Passed |
| TC-AUT-011 | Duplicate username rejected | Neg | P1 | API | Automated (Playwright): users.spec.ts | Passed |
| TC-AUT-012 | Deactivated user cannot log in | Pos | P1 | UI+API | Automated (Playwright): auth.spec.ts, users.spec.ts | Passed |
| TC-AUT-013 | Admin resets a password | Pos | P2 | UI | Automated (Playwright): auth.spec.ts | Passed |
| TC-AUT-014 | Non-admin cannot manage users | Neg | P1 | API | Automated (Playwright): users.spec.ts | Defect-linked |
| TC-AUT-015 | Username length limits | Bnd | P2 | API | Automated (Playwright): users.spec.ts | Passed |
| TC-AUT-016 | User changes own password with a valid new password | Pos | P1 | UI | Automated (Playwright): account.spec.ts | Passed |
| TC-AUT-017 | Weak or common passwords rejected | Neg | P1 | API | Automated (Playwright): account.spec.ts | Passed |
| TC-AUT-018 | Length boundary at minLength-1 and minLength | Bnd | P1 | API | Automated (Playwright): account.spec.ts | Passed |
| TC-AUT-019 | Wrong current password rejected | Neg | P1 | UI+API | Automated (Playwright): account.spec.ts | Passed |
| TC-AUT-020 | Hash is salted and iterated; same password gives different hashes | Sec | P1 | Unit | Unit/API test references the ID | Not run |
| TC-AUT-021 | Account locks after maxLoginAttempts failures | Neg | P1 | UI+API | Automated (Playwright): auth.spec.ts | Passed |
| TC-AUT-022 | Lockout expires after lockoutMinutes | Pos | P2 | API | Unit/API test references the ID | Not run |
| TC-AUT-023 | Counter resets after success (N-1 failures then success) | Bnd | P1 | API | Not automated | Not run |
| TC-AUT-024 | Inactivity logout after configured timeout | Pos | P1 | UI | Automated (Playwright): account.spec.ts | Passed |
| TC-AUT-025 | Nurse uses break-glass with a reason and gains access | Pos | P2 | UI | Not automated | Not run |
| TC-AUT-026 | Empty or too short reason rejected | Neg | P2 | UI+API | Not automated | Not run |
| TC-AUT-027 | Roles without permission cannot use break-glass | Neg | P2 | API | Not automated | Not run |
| TC-AUT-028 | Admin sees break-glass review item | Pos | P2 | UI | Not automated | Not run |

### M2 PAT (27)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-PAT-001 | Register a valid patient | Pos | P1 | UI+API | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-002 | Missing required fields rejected | Neg | P1 | UI+API | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-003 | Invalid phone and email formats rejected | Neg | P1 | API | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-004 | Birth date boundaries: today OK, tomorrow rejected, over 120 years rejected | Bnd | P1 | API+Unit | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-005 | MRN is unique and sequential-safe | Pos | P1 | API | Unit/API test references the ID | Not run |
| TC-PAT-006 | Search by name, MRN, phone and DOB | Pos | P1 | UI | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-007 | No match shows empty state | Neg | P1 | UI | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-008 | Minimum query length enforced | Bnd | P2 | UI | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-009 | SQL metacharacters are treated as literal text | Sec | P1 | API | Unit/API test references the ID | Not run |
| TC-PAT-010 | Edit patient and see history entry | Pos | P1 | UI+API | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-011 | Invalid edit rejected, record unchanged | Neg | P1 | UI+API | Unit/API test references the ID | Not run |
| TC-PAT-012 | Pharmacist cannot edit patients | Neg | P1 | API | Unit/API test references the ID | Not run |
| TC-PAT-013 | Possible duplicate warns on same name + DOB | Pos | P1 | UI | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-014 | Different DOB gives no warning | Neg | P2 | API | Unit/API test references the ID | Not run |
| TC-PAT-015 | Continue-anyway requires and records a reason | Pos | P2 | UI+API | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-016 | Add allergy and chronic condition | Pos | P1 | UI | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-017 | Duplicate allergy rejected | Neg | P2 | API | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-018 | Maximum text length enforced | Bnd | P2 | API | Unit/API test references the ID | Not run |
| TC-PAT-019 | Removing an allergy is a soft change and audited | Pos | P2 | API | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-020 | Admin deactivates and reactivates a patient | Pos | P2 | UI | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-021 | Deactivated patient cannot be booked | Neg | P2 | API | Not automated | Not run |
| TC-PAT-022 | No hard-delete endpoint exists (G-07) | Neg | P1 | API | Unit/API test references the ID | Not run |
| TC-PAT-023 | Privacy notice acknowledgment stored with date and user | Pos | P1 | UI | Unit/API test references the ID | Not run |
| TC-PAT-024 | Registration cannot finish without acknowledgment status (acknowledged or declined) | Neg | P1 | UI | Unit/API test references the ID | Not run |
| TC-PAT-025 | Lists mask sensitive fields for roles without need | Pos | P1 | UI | Automated (Playwright): patients.spec.ts | Passed |
| TC-PAT-026 | Reveal for permitted role is audited | Pos | P1 | UI+API | Not automated | Not run |
| TC-PAT-027 | Billing clerk cannot see clinical data | Neg | P1 | API | Automated (Playwright): patients.spec.ts | Passed |

### M3 APT (22)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-APT-001 | Admin creates a weekly schedule for a doctor | Pos | P1 | UI+API | Automated (Playwright): appointments.spec.ts | Passed |
| TC-APT-002 | Overlapping schedule blocks rejected | Neg | P1 | API | Not automated | Not run |
| TC-APT-003 | End time before or equal to start rejected | Bnd | P1 | API | Not automated | Not run |
| TC-APT-004 | Day-off exception removes slots | Pos | P2 | UI | Unit/API test references the ID | Not run |
| TC-APT-005 | Receptionist books an appointment | Pos | P1 | UI+API | Automated (Playwright): appointments.spec.ts | Passed |
| TC-APT-006 | Booking in the past rejected | Neg | P1 | API | Not automated | Not run |
| TC-APT-007 | Outside doctor availability rejected | Neg | P1 | API | Not automated | Not run |
| TC-APT-008 | First and last slot of the day bookable, next slot not | Bnd | P1 | API | Unit/API test references the ID | Not run |
| TC-APT-009 | Reschedule to a free slot | Pos | P1 | UI | Automated (Playwright): appointments.spec.ts | Passed |
| TC-APT-010 | Cancel with a reason | Pos | P1 | UI | Automated (Playwright): appointments.spec.ts | Passed |
| TC-APT-011 | Cancel requires a reason | Neg | P1 | API | Automated (Playwright): appointments.spec.ts | Passed |
| TC-APT-012 | Completed appointment cannot be rescheduled | Neg | P2 | API | Unit/API test references the ID | Not run |
| TC-APT-013 | Double-booking the same doctor and time is blocked | Neg | P1 | API | Automated (Playwright): appointments.spec.ts | Passed |
| TC-APT-014 | Overlapping appointments for the same patient blocked | Neg | P1 | API | Not automated | Not run |
| TC-APT-015 | Two simultaneous requests for one slot: exactly one succeeds | Sec | P1 | API | Not automated | Not run |
| TC-APT-016 | Check in a scheduled patient | Pos | P1 | UI | Automated (Playwright): appointments.spec.ts | Skipped |
| TC-APT-017 | Walk-in creates appointment and queue entry | Pos | P1 | UI | Automated (Playwright): appointments.spec.ts | Passed |
| TC-APT-018 | Queue ordered by arrival/appointment time | Pos | P2 | UI | Unit/API test references the ID | Not run |
| TC-APT-019 | Cancelled appointment cannot be checked in | Neg | P2 | API | Not automated | Not run |
| TC-APT-020 | Valid status transitions succeed | Pos | P2 | API | Unit/API test references the ID | Not run |
| TC-APT-021 | Invalid transition rejected (Completed -> Scheduled) | Neg | P2 | API+Unit | Not automated | Not run |
| TC-APT-022 | No-show can be marked only after slot end | Pos | P2 | API | Not automated | Not run |

### M4 VIS (18)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-VIS-001 | Start visit from checked-in appointment and record vitals | Pos | P1 | UI+API | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-002 | Vitals range boundaries (temp, pulse, BP, SpO2) | Bnd | P1 | API+Unit | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-003 | Non-numeric vitals rejected | Neg | P1 | UI | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-004 | Cannot start visit for a not-checked-in appointment | Neg | P2 | API | Unit/API test references the ID | Not run |
| TC-VIS-005 | Doctor selects diagnosis from ICD-10 subset | Pos | P1 | UI | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-006 | Free-text or unknown code rejected | Neg | P1 | API | Unit/API test references the ID | Not run |
| TC-VIS-007 | Multiple diagnoses with exactly one primary | Pos | P2 | API | Not automated | Not run |
| TC-VIS-008 | Doctor saves draft clinical notes | Pos | P1 | UI | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-009 | Pharmacist cannot read or write notes | Neg | P1 | API | Unit/API test references the ID | Not run |
| TC-VIS-010 | Maximum note length enforced | Bnd | P2 | API | Unit/API test references the ID | Not run |
| TC-VIS-011 | Doctor signs and locks a note | Pos | P1 | UI+API | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-012 | Edit after sign blocked in UI and API (G-08) | Neg | P1 | UI+API | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-013 | Nurse cannot sign | Neg | P1 | API | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-014 | Addendum appended with author and time | Pos | P1 | UI+API | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-015 | Addendum on unsigned note rejected | Neg | P1 | API | Automated (Playwright): visits.spec.ts | Passed |
| TC-VIS-016 | Addendum cannot be edited or deleted | Neg | P2 | API | Unit/API test references the ID | Not run |
| TC-VIS-017 | Doctor sees chronological visit history | Pos | P2 | UI | Unit/API test references the ID | Not run |
| TC-VIS-018 | Receptionist denied clinical history | Neg | P1 | API | Automated (Playwright): visits.spec.ts | Passed |

### M5 RX (15)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-RX-001 | Doctor creates a prescription | Pos | P1 | UI+API | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-002 | Missing dose or frequency rejected | Neg | P1 | UI | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-003 | Duration 0 rejected, 1 and max accepted, max+1 rejected | Bnd | P2 | API | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-004 | Non-doctor cannot prescribe | Neg | P1 | API | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-005 | Allergy warning when drug class matches patient allergy | Pos | P1 | UI | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-006 | Override requires a reason and is recorded | Pos | P1 | UI+API | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-007 | Duplicate therapy warning | Pos | P2 | UI | Unit/API test references the ID | Not run |
| TC-RX-008 | No warning when no conflict | Neg | P2 | UI | Unit/API test references the ID | Not run |
| TC-RX-009 | Print view shows patient, drugs and doctor | Pos | P2 | UI | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-010 | Print view carries printable-only notice (no e-prescribing) | Pos | P2 | UI | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-011 | Doctor creates a lab order | Pos | P2 | UI+API | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-012 | Order without test name rejected | Neg | P2 | API | Unit/API test references the ID | Not run |
| TC-RX-013 | Nurse enters a result with abnormal flag | Pos | P2 | UI | Automated (Playwright): prescriptions.spec.ts | Passed |
| TC-RX-014 | Result for a non-existing order rejected | Neg | P2 | API | Unit/API test references the ID | Not run |
| TC-RX-015 | Numeric result range validation | Bnd | P2 | API | Unit/API test references the ID | Not run |

### M6 BIL (25)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-BIL-001 | Add a service with price | Pos | P1 | UI+API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-002 | Negative price rejected | Neg | P1 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-003 | Price 0 and max accepted, max+1 rejected | Bnd | P2 | API | Unit/API test references the ID | Not run |
| TC-BIL-004 | Duplicate service code rejected | Neg | P2 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-005 | Nurse cannot change prices | Neg | P2 | API | Unit/API test references the ID | Not run |
| TC-BIL-006 | Create invoice from a completed visit | Pos | P1 | UI+API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-007 | Invoice for an open visit blocked | Neg | P1 | API | Not automated | Not run |
| TC-BIL-008 | Second invoice for the same visit blocked | Neg | P1 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-009 | VisitCompleted event creates a draft invoice automatically (if enabled) | Pos | P2 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-010 | Tax calculated from configured rate | Pos | P1 | Unit+API | Unit/API test references the ID | Not run |
| TC-BIL-011 | Discount 0% and 100% accepted, above subtotal rejected | Bnd | P1 | Unit+API | Unit/API test references the ID | Not run |
| TC-BIL-012 | Changing tax rate affects only new invoices | Pos | P2 | API | Unit/API test references the ID | Not run |
| TC-BIL-013 | Rounding of cents is deterministic | Bnd | P1 | Unit | Not automated | Not run |
| TC-BIL-014 | Record cash payment | Pos | P1 | UI+API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-015 | Simulated card payment is labelled SIMULATED and stores no card data | Pos | P1 | UI+API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-016 | Overpayment rejected | Neg | P1 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-017 | Zero or negative amount rejected | Neg | P1 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-018 | Partial payment leaves outstanding balance | Pos | P1 | UI+API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-019 | Final payment closes invoice | Pos | P1 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-020 | Payment equal to balance accepted | Bnd | P1 | API | Not automated | Not run |
| TC-BIL-021 | Refund needs reason and admin approval | Pos | P2 | UI+API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-022 | Refund above paid amount rejected | Neg | P2 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-023 | Clerk cannot approve own refund | Neg | P2 | API | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-024 | Print invoice and receipt | Pos | P2 | UI | Automated (Playwright): billing.spec.ts | Passed |
| TC-BIL-025 | Unknown invoice id gives not-found | Neg | P2 | UI+API | Unit/API test references the ID | Not run |

### M7 INV (18)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-INV-001 | Add an inventory item | Pos | P1 | UI+API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-002 | Duplicate SKU rejected | Neg | P1 | API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-003 | Reorder level 0 accepted, negative rejected | Bnd | P2 | API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-004 | Receive a batch with lot and expiry | Pos | P1 | UI | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-005 | Past expiry date rejected on receipt | Neg | P1 | API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-006 | Expiry today is treated as expired | Bnd | P1 | API+Unit | Not automated | Not run |
| TC-INV-007 | Stock-in increases quantity | Pos | P1 | API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-008 | Adjustment requires a reason | Pos | P1 | UI+API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-009 | Adjustment without reason or below zero rejected | Neg | P1 | API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-010 | Dispense against a prescription decrements stock (FEFO) | Pos | P1 | UI+API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-011 | Expired batch cannot be dispensed (G-10) | Neg | P1 | UI+API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-012 | Insufficient stock rejected | Neg | P1 | API | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-013 | Dispense without prescription rejected | Neg | P1 | API | Unit/API test references the ID | Not run |
| TC-INV-014 | Dispense exact remaining quantity leaves 0 | Bnd | P1 | API | Unit/API test references the ID | Not run |
| TC-INV-015 | Two parallel dispenses cannot oversell | Sec | P2 | API | Unit/API test references the ID | Not run |
| TC-INV-016 | Low-stock alert appears at or below reorder level | Pos | P2 | UI | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-017 | Near-expiry alert within configured days | Pos | P2 | UI | Automated (Playwright): inventory.spec.ts | Passed |
| TC-INV-018 | No alert when above thresholds | Neg | P2 | UI | Not automated | Not run |

### M8 RPT (11)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-RPT-001 | Each role sees its own dashboard widgets | Pos | P1 | UI | Automated (Playwright): rbac.spec.ts | Passed |
| TC-RPT-002 | Widgets with unauthorized data are not shown or served | Neg | P1 | API | Automated (Playwright): reports.spec.ts | Passed |
| TC-RPT-003 | Daily appointment and new-patient counts match seed | Pos | P2 | UI+API | Not automated | Not run |
| TC-RPT-004 | Empty date range shows empty state | Bnd | P2 | UI | Unit/API test references the ID | Not run |
| TC-RPT-005 | Revenue by day/service/doctor reconciles with payments | Pos | P2 | API | Unit/API test references the ID | Not run |
| TC-RPT-006 | Outstanding invoices list matches balances | Pos | P2 | UI | Unit/API test references the ID | Not run |
| TC-RPT-007 | Nurse cannot open revenue reports | Neg | P2 | API | Automated (Playwright): reports.spec.ts | Passed |
| TC-RPT-008 | Stock status and expiring items report | Pos | P2 | UI | Unit/API test references the ID | Not run |
| TC-RPT-009 | CSV export content and audit event | Pos | P3 | API | Automated (Playwright): reports.spec.ts | Passed |
| TC-RPT-010 | Role without export permission denied | Neg | P3 | API | Automated (Playwright): reports.spec.ts | Passed |
| TC-RPT-011 | CSV formula injection neutralized | Sec | P2 | API | Unit/API test references the ID | Not run |

### M9 AUD (14)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-AUD-001 | Login success and failure are audited | Pos | P1 | API | Not automated | Not run |
| TC-AUD-002 | Patient read creates an audit event | Pos | P1 | API | Not automated | Not run |
| TC-AUD-003 | Edit stores before/after summary without raw PHI | Pos | P1 | API | Automated (Playwright): audit.spec.ts | Passed |
| TC-AUD-004 | Audit entries cannot be edited or deleted | Neg | P1 | API | Unit/API test references the ID | Not run |
| TC-AUD-005 | No passwords or tokens appear in audit data | Sec | P1 | API | Not automated | Not run |
| TC-AUD-006 | Admin filters by user, action and date | Pos | P1 | UI | Automated (Playwright): audit.spec.ts | Passed |
| TC-AUD-007 | Non-admin cannot open audit viewer | Neg | P1 | UI+API | Automated (Playwright): audit.spec.ts | Passed |
| TC-AUD-008 | Empty result shows empty state | Bnd | P2 | UI | Automated (Playwright): audit.spec.ts | Passed |
| TC-AUD-009 | Integrity check passes on untouched log | Pos | P1 | UI+API | Automated (Playwright): audit.spec.ts | Passed |
| TC-AUD-010 | Tampered row is detected | Neg | P1 | API | Unit/API test references the ID | Not run |
| TC-AUD-011 | Verification on empty or single-row log | Bnd | P2 | API | Unit/API test references the ID | Not run |
| TC-AUD-012 | Admin exports audit log and the export is audited | Pos | P2 | UI+API | Automated (Playwright): audit.spec.ts | Passed |
| TC-AUD-013 | Non-admin export denied | Neg | P2 | API | Automated (Playwright): audit.spec.ts | Passed |
| TC-AUD-014 | Export without reason rejected | Neg | P2 | API | Automated (Playwright): audit.spec.ts | Passed |

### M10 SET (18)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-SET-001 | Admin updates clinic profile and settings | Pos | P1 | UI | Automated (Playwright): settings.spec.ts | Passed |
| TC-SET-002 | Tax rate 0 and 100 accepted; -1 and 101 rejected | Bnd | P1 | API | Not automated | Not run |
| TC-SET-003 | Non-admin cannot change settings | Neg | P1 | API | Automated (Playwright): settings.spec.ts | Passed |
| TC-SET-004 | Admin disables then enables a module | Pos | P2 | UI | Automated (Playwright): settings-modules.spec.ts | Passed |
| TC-SET-005 | Authentication and Audit modules cannot be disabled | Neg | P2 | API | Automated (Playwright): settings.spec.ts | Passed |
| TC-SET-006 | One-click backup creates encrypted archive with checksum | Pos | P1 | UI+API | Automated (Playwright): settings.spec.ts | Passed |
| TC-SET-007 | Missing or read-only backup folder gives clear error | Neg | P1 | API | Not automated | Not run |
| TC-SET-008 | Backup file is not plaintext (no SQLite header, no patient names) | Sec | P1 | API | Not automated | Not run |
| TC-SET-009 | Restore returns data to backup state | Pos | P1 | UI+API | Not automated | Not run |
| TC-SET-010 | Tampered or truncated backup rejected before restore | Neg | P1 | API | Not automated | Not run |
| TC-SET-011 | Wrong key rejected | Neg | P2 | API | Automated (Playwright): settings.spec.ts | Passed |
| TC-SET-012 | Pre-restore safety copy created | Pos | P2 | API | Not automated | Not run |
| TC-SET-013 | PHI columns are ciphertext in the DB file | Pos | P1 | API | Unit/API test references the ID | Not run |
| TC-SET-014 | App reads and writes PHI transparently | Pos | P1 | UI | Not automated | Not run |
| TC-SET-015 | Missing key file stops startup with clear message | Neg | P1 | API | Not automated | Not run |
| TC-SET-016 | Tampered ciphertext detected (GCM auth tag) | Sec | P1 | Unit | Not automated | Not run |
| TC-SET-017 | Admin sets retention period | Pos | P2 | UI | Not automated | Not run |
| TC-SET-018 | Audit retention below 6 years rejected, 6 accepted | Bnd | P2 | API | Automated (Playwright): settings.spec.ts | Passed |

### TS (Technical stories) (18)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-TS-001 | Lint fails on snake_case variable | Neg | P1 | Static | Not automated | Not run |
| TC-TS-002 | Lint fails on camelCase function name | Neg | P1 | Static | Not automated | Not run |
| TC-TS-003 | Lint passes on compliant code | Pos | P1 | Static | Not automated | Not run |
| TC-TS-004 | All modules load via loader | Pos | P1 | API | Not automated | Not run |
| TC-TS-005 | Importing another module internals fails dependency check | Neg | P1 | Static | Not automated | Not run |
| TC-TS-006 | One action starts the app within 5 s and opens browser | Pos | P1 | UI+API | Not automated | Not run |
| TC-TS-007 | Busy port: next free port selected and printed | Neg | P2 | API | Not automated | Not run |
| TC-TS-008 | Stop script ends the process cleanly | Pos | P2 | API | Not automated | Not run |
| TC-TS-009 | Generator is deterministic for a fixed seed | Pos | P1 | Unit | Not automated | Not run |
| TC-TS-010 | Generated data contains no real-looking SSN or real identifiers (G-01) | Neg | P1 | Unit | Not automated | Not run |
| TC-TS-011 | CI pipeline runs lint, build, tests, audit | Pos | P2 | Static | Not automated | Not run |
| TC-TS-012 | Secret scan catches a planted dummy secret | Sec | P1 | Static | Not automated | Not run |
| TC-TS-013 | Shell layout responsive at desktop, laptop, tablet widths | Pos | P1 | UI | Not automated | Not run |
| TC-TS-014 | Reduced-motion setting disables animations | Pos | P2 | UI | Not automated | Not run |
| TC-TS-015 | Transitions between 150 and 250 ms | Pos | P2 | UI | Not automated | Not run |
| TC-TS-016 | DataProvider loads data.json and returns typed values | Pos | P1 | Unit | Not automated | Not run |
| TC-TS-017 | Invalid or incomplete data.json fails fast with clear message | Neg | P1 | Unit | Not automated | Not run |
| TC-TS-018 | No test data hard-coded in specs/pages (static scan) | Neg | P1 | Static | Not automated | Not run |

### SEC (Security (cross-cutting)) (14)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-SEC-001 | SQL injection across all text inputs and query params | Sec | P1 | API | Not automated | Not run |
| TC-SEC-002 | Stored XSS in patient name/notes is encoded on render | Sec | P1 | UI | Not automated | Not run |
| TC-SEC-003 | CSRF token required on state-changing requests | Sec | P1 | API | Not automated | Not run |
| TC-SEC-004 | Security headers present (helmet set) | Sec | P1 | API | Not automated | Not run |
| TC-SEC-005 | Session cookie flags HttpOnly, SameSite=Strict | Sec | P1 | API | Not automated | Not run |
| TC-SEC-006 | Login rate limiting | Sec | P1 | API | Not automated | Not run |
| TC-SEC-007 | Server listens on 127.0.0.1 only (G-16) | Sec | P1 | API | Not automated | Not run |
| TC-SEC-008 | No PHI/passwords/tokens in logs (G-06) | Sec | P1 | API | Not automated | Not run |
| TC-SEC-009 | Password hashes stored in required format (SHA-256 PBKDF2 construction) | Sec | P1 | API | Not automated | Not run |
| TC-SEC-010 | Errors expose no stack traces or SQL | Sec | P1 | API | Not automated | Not run |
| TC-SEC-011 | IDOR: changing ids in URLs cannot reach data outside role permission | Sec | P1 | API | Not automated | Not run |
| TC-SEC-012 | Session fixation: new session id after login | Sec | P2 | API | Not automated | Not run |
| TC-SEC-013 | Dependency audit has no high/critical (G-18) | Sec | P1 | Static | Not automated | Not run |
| TC-SEC-014 | Deny-by-default: every route in route table has an explicit permission | Sec | P1 | Unit | Not automated | Not run |

### ACC (Accessibility (cross-cutting)) (7)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-ACC-001 | axe scan on Login | A11y | P1 | UI | Automated (Playwright): accessibility.spec.ts | Passed |
| TC-ACC-002 | axe scan on Dashboard, Patient list/form, Appointment, Visit, Billing, Inventory | A11y | P1 | UI | Automated (Playwright): accessibility.spec.ts | Passed |
| TC-ACC-003 | Full keyboard navigation of login and patient registration | A11y | P1 | UI | Not automated | Not run |
| TC-ACC-004 | Form errors are announced (aria-live) and linked to fields | A11y | P1 | UI | Not automated | Not run |
| TC-ACC-005 | Color contrast meets WCAG 2.1 AA | A11y | P2 | UI | Not automated | Not run |
| TC-ACC-006 | prefers-reduced-motion honored | A11y | P2 | UI | Not automated | Not run |
| TC-ACC-007 | Zoom to 200% without loss of function | A11y | P2 | UI | Not automated | Not run |

### ISO (Module isolation) (5)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-ISO-001 | Disabling one module leaves all others working | Pos | P1 | UI | Not automated | Not run |
| TC-ISO-002 | Simulated runtime exception in one module is contained | Neg | P1 | API | Not automated | Not run |
| TC-ISO-003 | Frontend error boundary isolates a crashing module page | Neg | P1 | UI | Not automated | Not run |
| TC-ISO-004 | Contract test fails when a module public interface changes | Pos | P1 | Unit | Not automated | Not run |
| TC-ISO-005 | No circular dependencies between modules | Pos | P1 | Static | Not automated | Not run |

### DEP (Deployment) (4)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-DEP-001 | setup-clinic.bat on a fresh checkout | Pos | P1 | Manual+Script | Not automated | Not run |
| TC-DEP-002 | start-clinic.bat opens the browser on login | Pos | P1 | UI | Not automated | Not run |
| TC-DEP-003 | backup-clinic.bat creates encrypted backup | Pos | P2 | Script | Not automated | Not run |
| TC-DEP-004 | Local deployment guide commands work as written | Pos | P2 | Manual | Not automated | Not run |

### PRF (Performance) (5)

| ID | Title | Type | Pri | Target | Automation status | Result |
|---|---|---|---|---|---|---|
| TC-PRF-001 | Cold start under target | Pos | P1 | Script | Not automated | Not run |
| TC-PRF-002 | Idle and loaded memory under target | Pos | P1 | Script | Not automated | Not run |
| TC-PRF-003 | JMeter login/search/booking/invoice at 25 users | Pos | P1 | JMeter | Not automated | Not run |
| TC-PRF-004 | NBomber ramp + constant + spike scenarios | Pos | P1 | NBomber | Not automated | Not run |
| TC-PRF-005 | 30-minute soak shows no memory growth trend | Pos | P2 | JMeter/NBomber | Not automated | Not run |
