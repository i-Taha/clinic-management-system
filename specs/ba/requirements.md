# Requirements Specification

Status: DRAFT v0.1 (pending Gate 2) · Project: Clinic Management System (CMS) · Source: master prompt + `id-registry.md`.

## 1. Purpose
A lightweight, modular clinic management system for one outpatient clinic that runs entirely on one modest Windows machine, started with one action, with security and US healthcare privacy (HIPAA-aware) built in.

## 2. Users and roles
| Role | Main purpose |
|------|--------------|
| Admin | Users, schedules, settings, audit, backups, approvals |
| Doctor | Visits, notes, diagnoses, prescriptions, lab orders |
| Nurse | Check-in support, vitals, allergies, lab results |
| Receptionist | Patient registration, appointments, queue |
| BillingClerk | Services catalogue, invoices, payments |
| Pharmacist | Inventory, batches, dispensing |
| Clinic Operator / Developer / Tester | Technical stories (TS-xxx) only; not application end users |

## 3. Scope (MVP)
Modules M1-M10: M1 Authentication & Users (AUT); M2 Patients (PAT); M3 Appointments (APT); M4 Clinical Visits (VIS); M5 Prescriptions & Lab orders (RX); M6 Billing & Invoicing (BIL); M7 Inventory / Pharmacy (INV); M8 Reports & Dashboard (RPT); M9 Audit & Compliance (AUD); M10 Settings & Backup (SET).

## 4. Out of scope (MVP)
Insurance claims/EDI 837/835; real payment gateway; SMS/email; patient portal; telemedicine; HL7/FHIR; e-prescribing transmission and controlled-substance prescribing; cloud sync; multi-clinic/branch; mobile apps; AI clinical decision-making. Simulated features are labelled SIMULATED.

## 5. Constraints
Windows 10/11 · single process on 127.0.0.1 · embedded database · well-known JS/TS stack · synthetic data only · naming: camelCase variables, PascalCase functions · all deployment local · code pushed to a private GitHub repository only after approval.

## 6. Functional requirements

Each FR has the same number as its user story. Detailed behaviour is in `acceptance-criteria.md`.

### M1 Authentication & Users (AUT)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-AUT-001 | Capability: to log in with my username and password and log out when I finish (actor: signed-in staff member (any role)). | All | P1 | S1 | BR-AUT-01, BR-AUT-07 | NFR-012, NFR-014, NFR-020 |
| FR-AUT-002 | Capability: access limited to the functions my role needs, enforced on the server (actor: signed-in staff member (any role)). | All | P1 | S1 | BR-AUT-06 | NFR-012, NFR-015 |
| FR-AUT-003 | Capability: to create, edit, deactivate and reset passwords for staff accounts (actor: Admin). | Admin | P1 | S1 | BR-AUT-01, BR-AUT-02, BR-AUT-07, BR-AUT-09 | NFR-012, NFR-015 |
| FR-AUT-004 | Capability: to change my password under a clear password policy (actor: signed-in staff member (any role)). | All | P1 | S1 | BR-AUT-03 | NFR-012, NFR-020 |
| FR-AUT-005 | Capability: my account to lock after repeated failed logins and my session to end when I am idle (actor: signed-in staff member (any role)). | All | P1 | S1 | BR-AUT-04, BR-AUT-05 | NFR-012, NFR-014 |
| FR-AUT-006 | Capability: to use a logged emergency override to open a restricted patient record when delay would harm care (actor: Doctor or Nurse). | Doctor, Nurse | P2 | S5 | BR-AUT-08 | NFR-012, NFR-015 |

### M2 Patients (PAT)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-PAT-001 | Capability: to register a new patient with demographics and an emergency contact (actor: Receptionist). | Receptionist | P1 | S2 | BR-PAT-01, BR-PAT-02, BR-PAT-03 | NFR-018, NFR-020 |
| FR-PAT-002 | Capability: to search patients by name, MRN, date of birth or phone (actor: Receptionist, Doctor or Nurse). | Reception, Doctor, Nurse | P1 | S2 | BR-PAT-07, BR-AUD-01 | NFR-005, NFR-016 |
| FR-PAT-003 | Capability: to edit patient demographics and see who changed what and when (actor: Receptionist or Nurse). | Receptionist, Nurse | P1 | S2 | BR-PAT-01, BR-PAT-08 | NFR-015, NFR-026 |
| FR-PAT-004 | Capability: provide a warning when a new patient may duplicate an existing one (actor: Receptionist). | Receptionist | P1 | S2 | BR-PAT-04 | NFR-020 |
| FR-PAT-005 | Capability: to record a patient's allergies and chronic conditions (actor: Nurse or Doctor). | Nurse, Doctor | P1 | S2 | BR-PAT-08 | NFR-015 |
| FR-PAT-006 | Capability: to deactivate and reactivate patient records (actor: Admin). | Admin | P2 | S2 | BR-PAT-05 | NFR-026 |
| FR-PAT-007 | Capability: to record that a patient acknowledged the clinic's privacy notice (actor: Receptionist). | Receptionist | P1 | S2 | BR-PAT-06 | NFR-015 |
| FR-PAT-008 | Capability: to see only the patient fields my role needs (actor: signed-in staff member (any role)). | All | P1 | S2 | BR-PAT-07 | NFR-016, NFR-012 |

### M3 Appointments (APT)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-APT-001 | Capability: to define each doctor's weekly availability and time off (actor: Admin). | Admin | P1 | S2 | BR-APT-01, BR-APT-04 | NFR-020 |
| FR-APT-002 | Capability: to book an appointment for a patient with a doctor in a free slot (actor: Receptionist). | Receptionist | P1 | S2 | BR-APT-02, BR-APT-04, BR-APT-08 | NFR-005, NFR-020 |
| FR-APT-003 | Capability: to reschedule or cancel an appointment with a reason (actor: Receptionist). | Receptionist | P1 | S2 | BR-APT-05, BR-APT-06 | NFR-015 |
| FR-APT-004 | Capability: double-booking prevented for doctors and patients (actor: the system). | System | P1 | S2 | BR-APT-02, BR-APT-03 | NFR-026 |
| FR-APT-005 | Capability: to check in walk-ins and scheduled patients and see today's queue (actor: Receptionist or Nurse). | Receptionist, Nurse | P1 | S3 | BR-APT-06, BR-APT-08 | NFR-005, NFR-018 |
| FR-APT-006 | Capability: appointment statuses to follow a defined flow and to mark no-shows (actor: Receptionist or Doctor). | Receptionist, Doctor | P2 | S3 | BR-APT-06, BR-APT-07 | NFR-026 |

### M4 Clinical Visits (VIS)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-VIS-001 | Capability: to start a visit for a checked-in patient and record vitals (actor: Nurse or Doctor). | Nurse, Doctor | P1 | S3 | BR-VIS-01, BR-VIS-02 | NFR-020, NFR-015 |
| FR-VIS-002 | Capability: to add diagnoses by searching the local ICD-10 code list (actor: Doctor). | Doctor | P1 | S3 | BR-VIS-03 | NFR-020 |
| FR-VIS-003 | Capability: to write chief complaint, history, examination and plan (actor: Doctor). | Doctor | P1 | S3 | BR-VIS-01, BR-VIS-06 | NFR-015 |
| FR-VIS-004 | Capability: to sign and lock my visit note (actor: Doctor). | Doctor | P1 | S3 | BR-VIS-04, BR-VIS-06 | NFR-015, NFR-026 |
| FR-VIS-005 | Capability: to add a dated addendum to a signed note (actor: Doctor). | Doctor | P1 | S3 | BR-VIS-05 | NFR-015 |
| FR-VIS-006 | Capability: to view a patient's previous visits (actor: Doctor or Nurse). | Doctor, Nurse | P2 | S3 | BR-AUD-01, BR-PAT-07 | NFR-005, NFR-016 |

### M5 Prescriptions & Lab orders (RX)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-RX-001 | Capability: to add prescription lines (drug, dose, frequency, duration, instructions) to a visit (actor: Doctor). | Doctor | P1 | S3 | BR-RX-01, BR-RX-03, BR-RX-05 | NFR-020, NFR-015 |
| FR-RX-002 | Capability: an advisory warning when a drug matches a recorded allergy or an active prescription of the same drug (actor: Doctor). | Doctor | P1 | S3 | BR-RX-02, BR-RX-06, BR-RX-08 | NFR-020 |
| FR-RX-003 | Capability: to print a prescription (actor: Doctor or Pharmacist). | Doctor, Pharmacist | P2 | S3 | BR-RX-04, BR-AUD-01 | NFR-016 |
| FR-RX-004 | Capability: to order lab tests for a visit (actor: Doctor). | Doctor | P2 | S3 | BR-RX-07 | NFR-015 |
| FR-RX-005 | Capability: to enter a lab result manually (actor: Nurse). | Nurse | P2 | S3 | BR-RX-07 | NFR-015, NFR-020 |

### M6 Billing & Invoicing (BIL)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-BIL-001 | Capability: to maintain billable services with code and price (actor: Admin or Billing Clerk). | Admin, BillingClerk | P1 | S4 | BR-BIL-01 | NFR-020 |
| FR-BIL-002 | Capability: to create an invoice from a signed visit (actor: Billing Clerk). | BillingClerk | P1 | S4 | BR-BIL-02, BR-BIL-07 | NFR-026 |
| FR-BIL-003 | Capability: to apply a discount and the configured tax to an invoice (actor: Billing Clerk). | BillingClerk | P1 | S4 | BR-BIL-01, BR-BIL-03, BR-BIL-04 | NFR-026 |
| FR-BIL-004 | Capability: to record cash and simulated card payments (actor: Billing Clerk). | BillingClerk | P1 | S4 | BR-BIL-05, BR-BIL-06, BR-BIL-09 | NFR-016, NFR-026 |
| FR-BIL-005 | Capability: to accept partial payments and see outstanding balances (actor: Billing Clerk). | BillingClerk | P1 | S4 | BR-BIL-06, BR-BIL-07 | NFR-026 |
| FR-BIL-006 | Capability: to request a refund that an Admin approves (actor: Billing Clerk or Admin). | BillingClerk, Admin | P2 | S4 | BR-BIL-08 | NFR-015 |
| FR-BIL-007 | Capability: to print invoices and receipts (actor: Billing Clerk). | BillingClerk | P2 | S4 | BR-BIL-07, BR-BIL-09 | NFR-018 |

### M7 Inventory / Pharmacy (INV)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-INV-001 | Capability: to maintain medicine and supply items with unit, reorder level and a controlled flag (actor: Pharmacist). | Pharmacist | P1 | S4 | BR-INV-05, BR-INV-06 | NFR-020 |
| FR-INV-002 | Capability: to record batches with batch number and expiry date (actor: Pharmacist). | Pharmacist | P1 | S4 | BR-INV-02 | NFR-020 |
| FR-INV-003 | Capability: to add stock and adjust it with a reason (actor: Pharmacist). | Pharmacist | P1 | S4 | BR-INV-01, BR-INV-04 | NFR-015, NFR-026 |
| FR-INV-004 | Capability: to dispense prescription lines from stock (actor: Pharmacist). | Pharmacist | P1 | S4 | BR-INV-01, BR-INV-02, BR-INV-03, BR-INV-06, BR-INV-07 | NFR-015, NFR-026 |
| FR-INV-005 | Capability: alerts for low stock and near-expiry batches (actor: Pharmacist). | Pharmacist | P2 | S4 | BR-INV-05 | NFR-005 |

### M8 Reports & Dashboard (RPT)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-RPT-001 | Capability: provide a dashboard showing what matters for my role (actor: signed-in staff member (any role)). | All | P1 | S5 | BR-RPT-01, BR-RPT-03, BR-RPT-04 | NFR-005, NFR-018 |
| FR-RPT-002 | Capability: reports on appointments by status and patients registered (actor: Admin or Receptionist). | Admin, Reception | P2 | S5 | BR-RPT-01, BR-RPT-04 | NFR-005 |
| FR-RPT-003 | Capability: revenue reports by day, service and doctor and an outstanding-invoice report (actor: Admin or Billing Clerk). | Admin, BillingClerk | P2 | S5 | BR-RPT-01, BR-RPT-03 | NFR-005 |
| FR-RPT-004 | Capability: provide a stock status and expiring-items report (actor: Pharmacist or Admin). | Pharmacist, Admin | P2 | S5 | BR-RPT-01, BR-RPT-03 | NFR-005 |
| FR-RPT-005 | Capability: to export reports as CSV or print them with a stated reason (actor: Admin). | Admin | P3 | S5 | BR-RPT-02, BR-AUD-06 | NFR-016 |

### M9 Audit & Compliance (AUD)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-AUD-001 | Capability: record every PHI read, create, update, export, print and authentication event recorded in an append-only audit log (actor: the system). | System | P1 | S1 | BR-AUD-01, BR-AUD-02, BR-AUD-03, BR-AUD-04, BR-AUD-07 | NFR-015, NFR-016 |
| FR-AUD-002 | Capability: to view and filter the audit log by user, date range, action and entity (actor: Admin). | Admin | P1 | S2 | BR-AUD-01, BR-AUD-06 | NFR-005, NFR-015 |
| FR-AUD-003 | Capability: to verify the audit log's hash chain (actor: Admin). | Admin | P1 | S5 | BR-AUD-03 | NFR-015 |
| FR-AUD-004 | Capability: to export audit entries with a stated reason (actor: Admin). | Admin | P2 | S5 | BR-AUD-06 | NFR-015, NFR-016 |

### M10 Settings & Backup (SET)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-SET-001 | Capability: to set clinic profile, working hours, tax rate, slot length and security parameters (actor: Admin). | Admin | P1 | S5 | BR-SET-01 | NFR-020 |
| FR-SET-002 | Capability: to enable or disable optional modules (actor: Admin). | Admin | P2 | S5 | BR-SET-05 | NFR-021 |
| FR-SET-003 | Capability: to create an encrypted backup with one click (actor: Admin). | Admin | P1 | S5 | BR-SET-02 | NFR-022, NFR-013 |
| FR-SET-004 | Capability: to restore from a backup after verification (actor: Admin). | Admin | P1 | S5 | BR-SET-03 | NFR-022 |
| FR-SET-005 | Capability: PHI columns encrypted with AES-256-GCM before storage (actor: the system). | System | P1 | S5 | BR-SET-06 | NFR-013 |
| FR-SET-006 | Capability: to set record retention periods (actor: Admin). | Admin | P2 | S5 | BR-SET-04 | NFR-015 |

### Technical requirements (TS)

| FR | Description | Role | Pri | Sprint | Business rules | NFR |
|----|-------------|------|-----|--------|----------------|-----|
| FR-TS-001 | The project shall provide a configured repository with strict TypeScript, ESLint naming rules (camelCase variables, PascalCase functions), Prettier and pre-commit hooks. | Developer | P1 | S0 | BR-GEN-03 | NFR-023, NFR-027 |
| FR-TS-002 | The project shall provide a module loader that wraps each module in an error boundary and a dependency check that forbids cross-module internal imports and cycles. | Developer | P1 | S0 | BR-GEN-04 | NFR-021, NFR-023 |
| FR-TS-003 | The project shall provide to start the whole clinic system by double-clicking one file. | Clinic Operator | P1 | S0 | BR-GEN-05 | NFR-001, NFR-010, NFR-011, NFR-025 |
| FR-TS-004 | The project shall provide a deterministic generator that seeds fictional users, patients, doctors, drugs, services and appointments. | Developer | P1 | S0 | BR-GEN-01 | NFR-030 |
| FR-TS-005 | The project shall provide a GitHub Actions workflow that runs lint, build, tests, dependency audit and secret scan. | Developer | P2 | S0 | BR-GEN-03 | NFR-027, NFR-028 |
| FR-TS-006 | The project shall provide a UI shell with navigation, design tokens and motion rules. | Developer | P1 | S0 | BR-GEN-06 | NFR-017, NFR-018, NFR-019 |
| FR-TS-007 | The project shall provide a Playwright TypeScript framework with Page Object base classes and a typed DataProvider reading one data.json. | Tester | P1 | S1 | BR-GEN-07 | NFR-023, NFR-028 |

## 7. Requirement-to-story traceability

| Requirement | Story | Acceptance criteria | Test cases | Sprint | Status |
|-------------|-------|---------------------|-----------|--------|--------|
| FR-TS-001 | TS-001 | AC-TS-001-1..AC-TS-001-3 | TC-TS-001..TC-TS-003, TC-TS-019..TC-TS-020 | S0 | Not started |
| FR-TS-002 | TS-002 | AC-TS-002-1..AC-TS-002-3 | TC-TS-004..TC-TS-005, TC-TS-021..TC-TS-022 | S0 | Not started |
| FR-TS-003 | TS-003 | AC-TS-003-1..AC-TS-003-3 | TC-TS-006..TC-TS-008, TC-TS-023 | S0 | Not started |
| FR-TS-004 | TS-004 | AC-TS-004-1..AC-TS-004-2 | TC-TS-009..TC-TS-010 | S0 | Not started |
| FR-TS-005 | TS-005 | AC-TS-005-1..AC-TS-005-2 | TC-TS-011..TC-TS-012, TC-TS-024 | S0 | Not started |
| FR-TS-006 | TS-006 | AC-TS-006-1..AC-TS-006-3 | TC-TS-013..TC-TS-015, TC-TS-025 | S0 | Not started |
| FR-TS-007 | TS-007 | AC-TS-007-1..AC-TS-007-3 | TC-TS-016..TC-TS-018, TC-TS-026 | S1 | Not started |
| FR-AUT-001 | US-AUT-001 | AC-AUT-001-1..AC-AUT-001-4 | TC-AUT-001..TC-AUT-005, TC-AUT-029 | S1 | Not started |
| FR-AUT-002 | US-AUT-002 | AC-AUT-002-1..AC-AUT-002-5 | TC-AUT-006..TC-AUT-009, TC-AUT-030..TC-AUT-032 | S1 | Not started |
| FR-AUT-003 | US-AUT-003 | AC-AUT-003-1..AC-AUT-003-5 | TC-AUT-010..TC-AUT-015, TC-AUT-033 | S1 | Not started |
| FR-AUT-004 | US-AUT-004 | AC-AUT-004-1..AC-AUT-004-5 | TC-AUT-016..TC-AUT-020 | S1 | Not started |
| FR-AUT-005 | US-AUT-005 | AC-AUT-005-1..AC-AUT-005-4 | TC-AUT-021..TC-AUT-024, TC-AUT-034 | S1 | Not started |
| FR-AUT-006 | US-AUT-006 | AC-AUT-006-1..AC-AUT-006-4 | TC-AUT-025..TC-AUT-028, TC-AUT-035 | S5 | Not started |
| FR-AUD-001 | US-AUD-001 | AC-AUD-001-1..AC-AUD-001-5 | TC-AUD-001..TC-AUD-005, TC-AUD-015 | S1 | Not started |
| FR-AUD-002 | US-AUD-002 | AC-AUD-002-1..AC-AUD-002-4 | TC-AUD-006..TC-AUD-008, TC-AUD-016 | S2 | Not started |
| FR-AUD-003 | US-AUD-003 | AC-AUD-003-1..AC-AUD-003-3 | TC-AUD-009..TC-AUD-011 | S5 | Not started |
| FR-AUD-004 | US-AUD-004 | AC-AUD-004-1..AC-AUD-004-3 | TC-AUD-012..TC-AUD-014 | S5 | Not started |
| FR-PAT-001 | US-PAT-001 | AC-PAT-001-1..AC-PAT-001-4 | TC-PAT-001..TC-PAT-005 | S2 | Not started |
| FR-PAT-002 | US-PAT-002 | AC-PAT-002-1..AC-PAT-002-5 | TC-PAT-006..TC-PAT-009, TC-PAT-028 | S2 | Not started |
| FR-PAT-003 | US-PAT-003 | AC-PAT-003-1..AC-PAT-003-3 | TC-PAT-010..TC-PAT-012, TC-PAT-029..TC-PAT-030 | S2 | Not started |
| FR-PAT-004 | US-PAT-004 | AC-PAT-004-1..AC-PAT-004-3 | TC-PAT-013..TC-PAT-015, TC-PAT-031 | S2 | Not started |
| FR-PAT-005 | US-PAT-005 | AC-PAT-005-1..AC-PAT-005-4 | TC-PAT-016..TC-PAT-019, TC-PAT-032..TC-PAT-033 | S2 | Not started |
| FR-PAT-006 | US-PAT-006 | AC-PAT-006-1..AC-PAT-006-4 | TC-PAT-020..TC-PAT-022, TC-PAT-034..TC-PAT-035 | S2 | Not started |
| FR-PAT-007 | US-PAT-007 | AC-PAT-007-1..AC-PAT-007-2 | TC-PAT-023..TC-PAT-024, TC-PAT-036 | S2 | Not started |
| FR-PAT-008 | US-PAT-008 | AC-PAT-008-1..AC-PAT-008-3 | TC-PAT-025..TC-PAT-027, TC-PAT-037..TC-PAT-038 | S2 | Not started |
| FR-APT-001 | US-APT-001 | AC-APT-001-1..AC-APT-001-3 | TC-APT-001..TC-APT-004 | S2 | Not started |
| FR-APT-002 | US-APT-002 | AC-APT-002-1..AC-APT-002-4 | TC-APT-005..TC-APT-008, TC-APT-023 | S2 | Not started |
| FR-APT-003 | US-APT-003 | AC-APT-003-1..AC-APT-003-3 | TC-APT-009..TC-APT-012, TC-APT-024 | S2 | Not started |
| FR-APT-004 | US-APT-004 | AC-APT-004-1..AC-APT-004-3 | TC-APT-013..TC-APT-015, TC-APT-025 | S2 | Not started |
| FR-APT-005 | US-APT-005 | AC-APT-005-1..AC-APT-005-4 | TC-APT-016..TC-APT-019, TC-APT-026 | S3 | Not started |
| FR-APT-006 | US-APT-006 | AC-APT-006-1..AC-APT-006-4 | TC-APT-020..TC-APT-022 | S3 | Not started |
| FR-VIS-001 | US-VIS-001 | AC-VIS-001-1..AC-VIS-001-3 | TC-VIS-001..TC-VIS-004 | S3 | Not started |
| FR-VIS-002 | US-VIS-002 | AC-VIS-002-1..AC-VIS-002-3 | TC-VIS-005..TC-VIS-007 | S3 | Not started |
| FR-VIS-003 | US-VIS-003 | AC-VIS-003-1..AC-VIS-003-3 | TC-VIS-008..TC-VIS-010, TC-VIS-019..TC-VIS-020 | S3 | Not started |
| FR-VIS-004 | US-VIS-004 | AC-VIS-004-1..AC-VIS-004-3 | TC-VIS-011..TC-VIS-013, TC-VIS-021 | S3 | Not started |
| FR-VIS-005 | US-VIS-005 | AC-VIS-005-1..AC-VIS-005-3 | TC-VIS-014..TC-VIS-016, TC-VIS-022 | S3 | Not started |
| FR-VIS-006 | US-VIS-006 | AC-VIS-006-1..AC-VIS-006-2 | TC-VIS-017..TC-VIS-018, TC-VIS-023 | S3 | Not started |
| FR-RX-001 | US-RX-001 | AC-RX-001-1..AC-RX-001-4 | TC-RX-001..TC-RX-004, TC-RX-016 | S3 | Not started |
| FR-RX-002 | US-RX-002 | AC-RX-002-1..AC-RX-002-3 | TC-RX-005..TC-RX-008 | S3 | Not started |
| FR-RX-003 | US-RX-003 | AC-RX-003-1..AC-RX-003-2 | TC-RX-009..TC-RX-010, TC-RX-017 | S3 | Not started |
| FR-RX-004 | US-RX-004 | AC-RX-004-1..AC-RX-004-2 | TC-RX-011..TC-RX-012 | S3 | Not started |
| FR-RX-005 | US-RX-005 | AC-RX-005-1..AC-RX-005-3 | TC-RX-013..TC-RX-015, TC-RX-018 | S3 | Not started |
| FR-BIL-001 | US-BIL-001 | AC-BIL-001-1..AC-BIL-001-4 | TC-BIL-001..TC-BIL-005, TC-BIL-026 | S4 | Not started |
| FR-BIL-002 | US-BIL-002 | AC-BIL-002-1..AC-BIL-002-4 | TC-BIL-006..TC-BIL-009, TC-BIL-027 | S4 | Not started |
| FR-BIL-003 | US-BIL-003 | AC-BIL-003-1..AC-BIL-003-4 | TC-BIL-010..TC-BIL-013, TC-BIL-028 | S4 | Not started |
| FR-BIL-004 | US-BIL-004 | AC-BIL-004-1..AC-BIL-004-4 | TC-BIL-014..TC-BIL-017, TC-BIL-029 | S4 | Not started |
| FR-BIL-005 | US-BIL-005 | AC-BIL-005-1..AC-BIL-005-3 | TC-BIL-018..TC-BIL-020, TC-BIL-030 | S4 | Not started |
| FR-BIL-006 | US-BIL-006 | AC-BIL-006-1..AC-BIL-006-3 | TC-BIL-021..TC-BIL-023 | S4 | Not started |
| FR-BIL-007 | US-BIL-007 | AC-BIL-007-1..AC-BIL-007-2 | TC-BIL-024..TC-BIL-025, TC-BIL-031 | S4 | Not started |
| FR-INV-001 | US-INV-001 | AC-INV-001-1..AC-INV-001-3 | TC-INV-001..TC-INV-003, TC-INV-019 | S4 | Not started |
| FR-INV-002 | US-INV-002 | AC-INV-002-1..AC-INV-002-3 | TC-INV-004..TC-INV-006 | S4 | Not started |
| FR-INV-003 | US-INV-003 | AC-INV-003-1..AC-INV-003-3 | TC-INV-007..TC-INV-009 | S4 | Not started |
| FR-INV-004 | US-INV-004 | AC-INV-004-1..AC-INV-004-5 | TC-INV-010..TC-INV-015, TC-INV-020 | S4 | Not started |
| FR-INV-005 | US-INV-005 | AC-INV-005-1..AC-INV-005-3 | TC-INV-016..TC-INV-018 | S4 | Not started |
| FR-RPT-001 | US-RPT-001 | AC-RPT-001-1..AC-RPT-001-3 | TC-RPT-001..TC-RPT-002, TC-RPT-012 | S5 | Not started |
| FR-RPT-002 | US-RPT-002 | AC-RPT-002-1..AC-RPT-002-2 | TC-RPT-003..TC-RPT-004, TC-RPT-013 | S5 | Not started |
| FR-RPT-003 | US-RPT-003 | AC-RPT-003-1..AC-RPT-003-2 | TC-RPT-005..TC-RPT-007, TC-RPT-014 | S5 | Not started |
| FR-RPT-004 | US-RPT-004 | AC-RPT-004-1 | TC-RPT-008 | S5 | Not started |
| FR-RPT-005 | US-RPT-005 | AC-RPT-005-1..AC-RPT-005-3 | TC-RPT-009..TC-RPT-011, TC-RPT-015 | S5 | Not started |
| FR-SET-001 | US-SET-001 | AC-SET-001-1..AC-SET-001-3 | TC-SET-001..TC-SET-003 | S5 | Not started |
| FR-SET-002 | US-SET-002 | AC-SET-002-1..AC-SET-002-2 | TC-SET-004..TC-SET-005 | S5 | Not started |
| FR-SET-003 | US-SET-003 | AC-SET-003-1..AC-SET-003-3 | TC-SET-006..TC-SET-008 | S5 | Not started |
| FR-SET-004 | US-SET-004 | AC-SET-004-1..AC-SET-004-3 | TC-SET-009..TC-SET-012 | S5 | Not started |
| FR-SET-005 | US-SET-005 | AC-SET-005-1..AC-SET-005-3 | TC-SET-013..TC-SET-016 | S5 | Not started |
| FR-SET-006 | US-SET-006 | AC-SET-006-1..AC-SET-006-3 | TC-SET-017..TC-SET-019 | S5 | Not started |

## 8. Related documents
`non-functional-requirements.md`, `business-rules.md`, `acceptance-criteria.md`, `user-stories.md`, `glossary.md`, `clarification-questions.md`, `assumptions-log.md`, `../constitution.md`.