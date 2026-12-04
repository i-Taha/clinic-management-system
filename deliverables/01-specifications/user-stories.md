# Clinic user stories (65)

Source: `specs/ba/user-stories.md` (status DRAFT v0.1) and `specs/ba/acceptance-criteria.md`. Every figure below was computed by script from those two files: **65 stories, 230 story points, 210 acceptance criteria (AC)**. The file header of `user-stories.md` states "65 stories, 230 story points", which the script confirms.

## Summary per module

| Module | Stories | Points | P1 | P2 | P3 | Acceptance criteria |
|---|---|---|---|---|---|---|
| M1 Authentication & Users (AUT) | 6 | 22 | 5 | 1 | 0 | 27 |
| M2 Patients (PAT) | 8 | 24 | 7 | 1 | 0 | 28 |
| M3 Appointments (APT) | 6 | 23 | 5 | 1 | 0 | 21 |
| M4 Clinical Visits (VIS) | 6 | 19 | 5 | 1 | 0 | 17 |
| M5 Prescriptions & Lab orders (RX) | 5 | 16 | 2 | 3 | 0 | 14 |
| M6 Billing & Invoicing (BIL) | 7 | 24 | 5 | 2 | 0 | 24 |
| M7 Inventory / Pharmacy (INV) | 5 | 17 | 4 | 1 | 0 | 17 |
| M8 Reports & Dashboard (RPT) | 5 | 15 | 1 | 3 | 1 | 11 |
| M9 Audit & Compliance (AUD) | 4 | 13 | 3 | 1 | 0 | 15 |
| M10 Settings & Backup (SET) | 6 | 26 | 4 | 2 | 0 | 17 |
| Technical stories (TS) | 7 | 31 | 6 | 1 | 0 | 19 |
| **Total** | 65 | 230 | 47 | 17 | 1 | 210 |

The 58 `US-` stories belong to the ten application modules M1 to M10; the 7 `TS-` stories are technical stories (developer, operator, tester) with no end-user role.

## How to read a row

ID, role / want / benefit (the "As a ..., I want ..., so that ..." sentence split into three columns), priority (P1 highest), story points, sprint, the acceptance criteria IDs that belong to the story (as they appear in `acceptance-criteria.md`) and their count. Acceptance criteria wording is in `acceptance-criteria-summary.md` and in the source file.

## M1 Authentication & Users (AUT)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-AUT-001 | signed-in staff member (any role) | to log in with my username and password and log out when I finish | only authorized staff can reach clinic data | P1 | 3 | S1 | AC-AUT-001-1..4 | 4 |
| US-AUT-002 | signed-in staff member (any role) | access limited to the functions my role needs, enforced on the server | staff see only the minimum necessary information | P1 | 5 | S1 | AC-AUT-002-1..5 | 5 |
| US-AUT-003 | Admin | to create, edit, deactivate and reset passwords for staff accounts | access follows staff changes without sharing accounts | P1 | 5 | S1 | AC-AUT-003-1..5 | 5 |
| US-AUT-004 | signed-in staff member (any role) | to change my password under a clear password policy | my account stays protected | P1 | 3 | S1 | AC-AUT-004-1..5 | 5 |
| US-AUT-005 | signed-in staff member (any role) | my account to lock after repeated failed logins and my session to end when I am idle | unattended or guessed access is limited | P1 | 3 | S1 | AC-AUT-005-1..4 | 4 |
| US-AUT-006 | Doctor or Nurse | to use a logged emergency override to open a restricted patient record when delay would harm care | urgent care is not blocked while access remains accountable | P2 | 3 | S5 | AC-AUT-006-1..4 | 4 |

Module total: 6 stories, 22 points, 27 acceptance criteria.

## M2 Patients (PAT)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-PAT-001 | Receptionist | to register a new patient with demographics and an emergency contact | patients can be scheduled and treated with a unique record | P1 | 5 | S2 | AC-PAT-001-1..4 | 4 |
| US-PAT-002 | Receptionist, Doctor or Nurse | to search patients by name, MRN, date of birth or phone | I can find the right record quickly | P1 | 3 | S2 | AC-PAT-002-1..5 | 5 |
| US-PAT-003 | Receptionist or Nurse | to edit patient demographics and see who changed what and when | records stay accurate and accountable | P1 | 3 | S2 | AC-PAT-003-1..3 | 3 |
| US-PAT-004 | Receptionist | a warning when a new patient may duplicate an existing one | duplicate records are avoided | P1 | 3 | S2 | AC-PAT-004-1..3 | 3 |
| US-PAT-005 | Nurse or Doctor | to record a patient's allergies and chronic conditions | clinicians see them on every visit | P1 | 3 | S2 | AC-PAT-005-1..4 | 4 |
| US-PAT-006 | Admin | to deactivate and reactivate patient records | no clinical data is ever hard-deleted | P2 | 2 | S2 | AC-PAT-006-1..4 | 4 |
| US-PAT-007 | Receptionist | to record that a patient acknowledged the clinic's privacy notice | the clinic can show the acknowledgment on file | P1 | 2 | S2 | AC-PAT-007-1..2 | 2 |
| US-PAT-008 | signed-in staff member (any role) | to see only the patient fields my role needs | the minimum necessary standard is followed | P1 | 3 | S2 | AC-PAT-008-1..3 | 3 |

Module total: 8 stories, 24 points, 28 acceptance criteria.

## M3 Appointments (APT)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-APT-001 | Admin | to define each doctor's weekly availability and time off | appointments can only be booked when the doctor works | P1 | 5 | S2 | AC-APT-001-1..3 | 3 |
| US-APT-002 | Receptionist | to book an appointment for a patient with a doctor in a free slot | patients are seen at a planned time | P1 | 5 | S2 | AC-APT-002-1..4 | 4 |
| US-APT-003 | Receptionist | to reschedule or cancel an appointment with a reason | schedule changes are accurate and traceable | P1 | 3 | S2 | AC-APT-003-1..3 | 3 |
| US-APT-004 | the system | double-booking prevented for doctors and patients | no one is scheduled twice at the same time | P1 | 3 | S2 | AC-APT-004-1..3 | 3 |
| US-APT-005 | Receptionist or Nurse | to check in walk-ins and scheduled patients and see today's queue | waiting patients are handled in an orderly way | P1 | 5 | S3 | AC-APT-005-1..4 | 4 |
| US-APT-006 | Receptionist or Doctor | appointment statuses to follow a defined flow and to mark no-shows | queue and reports reflect what really happened | P2 | 2 | S3 | AC-APT-006-1..4 | 4 |

Module total: 6 stories, 23 points, 21 acceptance criteria.

## M4 Clinical Visits (VIS)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-VIS-001 | Nurse or Doctor | to start a visit for a checked-in patient and record vitals | clinical data is captured consistently | P1 | 5 | S3 | AC-VIS-001-1..3 | 3 |
| US-VIS-002 | Doctor | to add diagnoses by searching the local ICD-10 code list | diagnoses are coded consistently without invented codes | P1 | 3 | S3 | AC-VIS-002-1..3 | 3 |
| US-VIS-003 | Doctor | to write chief complaint, history, examination and plan | the visit is documented | P1 | 3 | S3 | AC-VIS-003-1..3 | 3 |
| US-VIS-004 | Doctor | to sign and lock my visit note | the signed record is a reliable legal-quality record | P1 | 3 | S3 | AC-VIS-004-1..3 | 3 |
| US-VIS-005 | Doctor | to add a dated addendum to a signed note | corrections are made without altering the original | P1 | 3 | S3 | AC-VIS-005-1..3 | 3 |
| US-VIS-006 | Doctor or Nurse | to view a patient's previous visits | I can treat with context | P2 | 2 | S3 | AC-VIS-006-1..2 | 2 |

Module total: 6 stories, 19 points, 17 acceptance criteria.

## M5 Prescriptions & Lab orders (RX)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-RX-001 | Doctor | to add prescription lines (drug, dose, frequency, duration, instructions) to a visit | the pharmacist and patient know exactly what to dispense and take | P1 | 5 | S3 | AC-RX-001-1..4 | 4 |
| US-RX-002 | Doctor | an advisory warning when a drug matches a recorded allergy or an active prescription of the same drug | obvious risks are surfaced while the clinical decision stays mine | P1 | 3 | S3 | AC-RX-002-1..3 | 3 |
| US-RX-003 | Doctor or Pharmacist | to print a prescription | the patient can take it to be dispensed | P2 | 2 | S3 | AC-RX-003-1..2 | 2 |
| US-RX-004 | Doctor | to order lab tests for a visit | tests are tracked to their results | P2 | 3 | S3 | AC-RX-004-1..2 | 2 |
| US-RX-005 | Nurse | to enter a lab result manually | results are available to the Doctor | P2 | 3 | S3 | AC-RX-005-1..3 | 3 |

Module total: 5 stories, 16 points, 14 acceptance criteria.

## M6 Billing & Invoicing (BIL)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-BIL-001 | Admin or Billing Clerk | to maintain billable services with code and price | invoices use consistent prices | P1 | 3 | S4 | AC-BIL-001-1..4 | 4 |
| US-BIL-002 | Billing Clerk | to create an invoice from a signed visit | services rendered are billed | P1 | 5 | S4 | AC-BIL-002-1..4 | 4 |
| US-BIL-003 | Billing Clerk | to apply a discount and the configured tax to an invoice | totals are correct | P1 | 3 | S4 | AC-BIL-003-1..4 | 4 |
| US-BIL-004 | Billing Clerk | to record cash and simulated card payments | the clinic knows what has been paid | P1 | 5 | S4 | AC-BIL-004-1..4 | 4 |
| US-BIL-005 | Billing Clerk | to accept partial payments and see outstanding balances | unpaid amounts are tracked | P1 | 3 | S4 | AC-BIL-005-1..3 | 3 |
| US-BIL-006 | Billing Clerk or Admin | to request a refund that an Admin approves | refunds are controlled | P2 | 3 | S4 | AC-BIL-006-1..3 | 3 |
| US-BIL-007 | Billing Clerk | to print invoices and receipts | patients receive proof of charges and payment | P2 | 2 | S4 | AC-BIL-007-1..2 | 2 |

Module total: 7 stories, 24 points, 24 acceptance criteria.

## M7 Inventory / Pharmacy (INV)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-INV-001 | Pharmacist | to maintain medicine and supply items with unit, reorder level and a controlled flag | stock can be tracked | P1 | 3 | S4 | AC-INV-001-1..3 | 3 |
| US-INV-002 | Pharmacist | to record batches with batch number and expiry date | expired stock is never dispensed | P1 | 3 | S4 | AC-INV-002-1..3 | 3 |
| US-INV-003 | Pharmacist | to add stock and adjust it with a reason | stock levels are accurate and explainable | P1 | 3 | S4 | AC-INV-003-1..3 | 3 |
| US-INV-004 | Pharmacist | to dispense prescription lines from stock | the patient receives the prescribed medicine and stock stays correct | P1 | 5 | S4 | AC-INV-004-1..5 | 5 |
| US-INV-005 | Pharmacist | alerts for low stock and near-expiry batches | I can reorder or remove stock in time | P2 | 3 | S4 | AC-INV-005-1..3 | 3 |

Module total: 5 stories, 17 points, 17 acceptance criteria.

## M8 Reports & Dashboard (RPT)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-RPT-001 | signed-in staff member (any role) | a dashboard showing what matters for my role | I see my daily work at a glance | P1 | 5 | S5 | AC-RPT-001-1..3 | 3 |
| US-RPT-002 | Admin or Receptionist | reports on appointments by status and patients registered | I can monitor clinic activity | P2 | 3 | S5 | AC-RPT-002-1..2 | 2 |
| US-RPT-003 | Admin or Billing Clerk | revenue reports by day, service and doctor and an outstanding-invoice report | I can monitor income and unpaid balances | P2 | 3 | S5 | AC-RPT-003-1..2 | 2 |
| US-RPT-004 | Pharmacist or Admin | a stock status and expiring-items report | I can plan purchasing | P2 | 2 | S5 | AC-RPT-004-1 | 1 |
| US-RPT-005 | Admin | to export reports as CSV or print them with a stated reason | reports can be shared when required | P3 | 2 | S5 | AC-RPT-005-1..3 | 3 |

Module total: 5 stories, 15 points, 11 acceptance criteria.

## M9 Audit & Compliance (AUD)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-AUD-001 | the system | every PHI read, create, update, export, print and authentication event recorded in an append-only audit log | the clinic can account for who accessed or changed patient data | P1 | 5 | S1 | AC-AUD-001-1..5 | 5 |
| US-AUD-002 | Admin | to view and filter the audit log by user, date range, action and entity | I can review access and investigate incidents | P1 | 3 | S2 | AC-AUD-002-1..4 | 4 |
| US-AUD-003 | Admin | to verify the audit log's hash chain | tampering with audit records is detectable | P1 | 3 | S5 | AC-AUD-003-1..3 | 3 |
| US-AUD-004 | Admin | to export audit entries with a stated reason | I can provide records for compliance review | P2 | 2 | S5 | AC-AUD-004-1..3 | 3 |

Module total: 4 stories, 13 points, 15 acceptance criteria.

## M10 Settings & Backup (SET)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| US-SET-001 | Admin | to set clinic profile, working hours, tax rate, slot length and security parameters | the system matches how the clinic operates | P1 | 3 | S5 | AC-SET-001-1..3 | 3 |
| US-SET-002 | Admin | to enable or disable optional modules | the clinic uses only what it needs and a disabled module cannot affect others | P2 | 3 | S5 | AC-SET-002-1..2 | 2 |
| US-SET-003 | Admin | to create an encrypted backup with one click | data can be recovered after a failure | P1 | 5 | S5 | AC-SET-003-1..3 | 3 |
| US-SET-004 | Admin | to restore from a backup after verification | the clinic can recover from data loss | P1 | 5 | S5 | AC-SET-004-1..3 | 3 |
| US-SET-005 | the system | PHI columns encrypted with AES-256-GCM before storage | patient data is unreadable if the database file is copied | P1 | 8 | S5 | AC-SET-005-1..3 | 3 |
| US-SET-006 | Admin | to set record retention periods | the clinic can follow its retention policy | P2 | 2 | S5 | AC-SET-006-1..3 | 3 |

Module total: 6 stories, 26 points, 17 acceptance criteria.

## Technical stories (TS)

| ID | Role | I want | So that | Pri | Pts | Sprint | AC IDs | AC count |
|---|---|---|---|---|---|---|---|---|
| TS-001 | developer | a configured repository with strict TypeScript, ESLint naming rules (camelCase variables, PascalCase functions), Prettier and pre-commit hooks | naming and quality standards are enforced automatically instead of by memory | P1 | 5 | S0 | AC-TS-001-1..3 | 3 |
| TS-002 | developer | a module loader that wraps each module in an error boundary and a dependency check that forbids cross-module internal imports and cycles | one failing module cannot take down the others | P1 | 5 | S0 | AC-TS-002-1..3 | 3 |
| TS-003 | clinic operator | to start the whole clinic system by double-clicking one file | I never need several terminals, instances or a separate database service | P1 | 5 | S0 | AC-TS-003-1..3 | 3 |
| TS-004 | developer | a deterministic generator that seeds fictional users, patients, doctors, drugs, services and appointments | development, demos and tests never need real patient data | P1 | 3 | S0 | AC-TS-004-1..2 | 2 |
| TS-005 | developer | a GitHub Actions workflow that runs lint, build, tests, dependency audit and secret scan | regressions and vulnerabilities are caught on every push | P2 | 3 | S0 | AC-TS-005-1..2 | 2 |
| TS-006 | developer | a UI shell with navigation, design tokens and motion rules | all modules share one clean, accessible, consistent look | P1 | 5 | S0 | AC-TS-006-1..3 | 3 |
| TS-007 | tester | a Playwright TypeScript framework with Page Object base classes and a typed DataProvider reading one data.json | test data is changed in one place only | P1 | 5 | S1 | AC-TS-007-1..3 | 3 |

Module total: 7 stories, 31 points, 19 acceptance criteria.
