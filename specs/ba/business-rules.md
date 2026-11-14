# Business Rules

Status: DRAFT v0.1 (pending Gate 2). Rules marked ASSUMPTION or Pending are not approved business decisions; they use safe defaults and are listed in `assumptions-log.md` / `clarification-questions.md`. No clinical or legal content is invented here.

## General

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-GEN-01 | Only synthetic (fictional) data is used in repository, tests, demos and load tests. | Master prompt G-01 | Approved (CQ-006) |
| BR-GEN-02 | All timestamps are stored in UTC ISO-8601; display uses local clinic time. | Master prompt 3 | Approved |
| BR-GEN-03 | Variables and properties use camelCase; functions use PascalCase; enforced by lint. | Master prompt 3 | Approved |
| BR-GEN-04 | Modules interact only through public interfaces; a failing module must not stop others. | Master prompt 4 | Approved |
| BR-GEN-05 | The application starts with one action, binds to 127.0.0.1 only and needs no separate DB service. | Master prompt 2 | Approved |
| BR-GEN-06 | Animations are subtle (150-250 ms) and respect reduced-motion settings. | Master prompt 14 | Approved |
| BR-GEN-07 | All test data lives in one data.json; no hard-coded data in specs or page objects. | Master prompt 12 | Approved |

## Authentication & Users

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-AUT-01 | Usernames are unique; no shared accounts. | HIPAA unique user ID (master prompt 7.1) | Approved |
| BR-AUT-02 | Each user has exactly one role in the MVP. | ASSUMPTION A14 | Assumption - default applies; confirm |
| BR-AUT-03 | Passwords: minimum 12 characters, maximum 128, not on a common-password blocklist; values configurable. | NIST 800-63B direction (master prompt M1) | Approved direction; values ASSUMPTION |
| BR-AUT-04 | Account locks after 5 consecutive failed logins for 15 minutes (both configurable). | ASSUMPTION A15 | Assumption - default applies; confirm |
| BR-AUT-05 | Idle sessions expire after 15 minutes (configurable). | Master prompt M1 | Approved |
| BR-AUT-06 | Access is denied by default; every endpoint has an explicit role permission mapping enforced on the server. | Master prompt G-13 | Approved |
| BR-AUT-07 | Users are deactivated, never hard-deleted; deactivated users cannot log in. | Master prompt G-07 spirit | Approved |
| BR-AUT-08 | Break-glass requires a reason, is time-limited (default 30 minutes), is audited and creates an Admin review item. What it overrides is pending CQ-018; disabled until answered. | Master prompt M1; CQ-018 | Pending - feature disabled until CQ-018 approved |
| BR-AUT-09 | The last active Admin cannot be deactivated or have its role changed. | ASSUMPTION A16 | Assumption - default applies |

## Audit & Compliance

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-AUD-01 | Every PHI read, create, update, export, print, search and every authentication event is audited. | Master prompt G-14 | Approved |
| BR-AUD-02 | The audit log is append-only; no update or delete. | Master prompt M9 | Approved |
| BR-AUD-03 | Each audit entry stores a SHA-256 hash chained to the previous entry. | Master prompt M9 | Approved |
| BR-AUD-04 | Audit details contain no PHI values, passwords or tokens; only ids and field names. | Master prompt G-06 | Approved |
| BR-AUD-05 | Audit retention is configurable and never below 6 years. | 45 CFR 164.316(b)(2) documentation guidance (to verify) | Approved direction |
| BR-AUD-06 | Exporting PHI or audit data requires Admin permission and a stated reason, and is audited. | Master prompt G-04 | Approved |
| BR-AUD-07 | If an audit entry cannot be written, the PHI action is rejected (fail closed). | ASSUMPTION A17 | Assumption - default applies; confirm |

## Patients

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-PAT-01 | MRN is auto-generated, unique and immutable. | Master prompt M2 | Approved |
| BR-PAT-02 | Required at registration: first name, last name, date of birth, sex, phone. | ASSUMPTION A18 | Assumption - default applies; confirm |
| BR-PAT-03 | Date of birth cannot be in the future or more than 120 years ago. | Master prompt G-11 | Approved |
| BR-PAT-04 | A possible duplicate is a patient with the same last name and date of birth; registration may continue only with a recorded reason. | ASSUMPTION A19 | Assumption - default applies; confirm |
| BR-PAT-05 | Patients are deactivated, never hard-deleted; a patient with future appointments cannot be deactivated. | Master prompt G-07; A20 | Approved; second clause assumption |
| BR-PAT-06 | Privacy-notice acknowledgment is recorded; a missing acknowledgment shows a banner but does not block care. | ASSUMPTION A21 | Assumption - default applies; confirm |
| BR-PAT-07 | Field visibility follows minimum necessary per role; the role-to-field matrix is defined in security design and approved at Gate 5; enforced server-side. | Master prompt G-03 | Approved principle; matrix pending Gate 5 |
| BR-PAT-08 | Changes to patient data keep a history of who changed which field and when. | Master prompt M2 | Approved |
| BR-PAT-09 | Minor-patient consent rules are not implemented; only an optional guardian contact is stored. Rules depend on state (CQ-012). | CQ-012 | Deferred until state known |

## Appointments

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-APT-01 | Slot length is configurable (default 15 minutes). | ASSUMPTION A22 | Assumption - default applies |
| BR-APT-02 | A doctor cannot have two appointments in the same slot. | Master prompt M3 | Approved |
| BR-APT-03 | A patient cannot have overlapping appointments. | Master prompt M3 | Approved |
| BR-APT-04 | Appointments can only be booked in the future and within doctor availability; walk-ins are exempt. | Master prompt M3 | Approved |
| BR-APT-05 | Cancellation requires a reason; cancelled appointments are retained. | Master prompt M3 | Approved |
| BR-APT-06 | Allowed status flow: Scheduled to Checked-in to In-consultation to Completed; Scheduled to Cancelled; Scheduled to No-show; no backward moves. | Master prompt M3 | Approved |
| BR-APT-07 | No-show can only be set after the scheduled start time. | ASSUMPTION A23 | Assumption - default applies |
| BR-APT-08 | Only active patients can be booked or checked in. | Master prompt M2/M3 | Approved |

## Clinical Visits

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-VIS-01 | A visit links one patient and one doctor; an appointment is optional (walk-in). | Master prompt M4 | Approved |
| BR-VIS-02 | Vitals are validated against configurable plausibility limits. Default limits must come from a cited source and be approved by the human; they are data-quality checks, not clinical advice. Until approved, only basic numeric and positive checks apply. | Master prompt G-11, G-12 | Pending - limits require cited source and approval |
| BR-VIS-03 | Diagnoses use only codes from a local ICD-10 subset loaded from an official published code list; no invented codes. | Master prompt G-12 | Approved; source list to be cited |
| BR-VIS-04 | A signed note is immutable. | Master prompt G-08 | Approved |
| BR-VIS-05 | Corrections to signed notes are dated addenda with author; the original is never changed. | Master prompt G-08 | Approved |
| BR-VIS-06 | Only Doctors write clinical notes; only the authoring Doctor can sign; Nurses record vitals. | ASSUMPTION A24 | Assumption - default applies; confirm |

## Prescriptions & Lab

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-RX-01 | A prescription belongs to one visit and one prescribing Doctor. | Master prompt M5 | Approved |
| BR-RX-02 | Allergy and duplicate warnings are advisory; continuing requires acknowledgment with a reason, which is audited. | Master prompt G-09 | Approved |
| BR-RX-03 | Items flagged controlled cannot be prescribed or dispensed in the MVP. | Master prompt CQ-011 | Approved |
| BR-RX-04 | Prescriptions are printable only; nothing is transmitted electronically. | Master prompt M5 | Approved |
| BR-RX-05 | Each line requires drug, dose, frequency and duration; maximum duration is a configurable data-quality limit (default value needs human approval). | Master prompt M5; G-11 | Pending - default maximum needs approval |
| BR-RX-06 | Duplicate therapy means the same catalogue drug already active for the patient. | ASSUMPTION A25 | Assumption - default applies |
| BR-RX-07 | Lab tests come from a configurable list; results are entered manually by Nurses; the abnormal flag is manual. | Master prompt M5 | Approved |
| BR-RX-08 | The system contains no dosage limits or drug-interaction database; warnings use only recorded allergies and the patient's active prescriptions. | Master prompt G-12 | Approved |

## Billing

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-BIL-01 | Money is stored in integer cents in USD. | Master prompt 3 | Approved |
| BR-BIL-02 | An invoice is created only from a Signed visit; one visit has at most one invoice. | ASSUMPTION A26 | Assumption - default applies; confirm |
| BR-BIL-03 | Tax rate is configurable; default 0 until the human approves a rate (CQ-019). Tax is applied after discount; rounding is half-up to the cent. | CQ-019 | Pending - tax 0 until approved |
| BR-BIL-04 | A discount cannot exceed the subtotal or make the total negative. | Master prompt M6 | Approved |
| BR-BIL-05 | Payment methods in the MVP are cash and simulated card; no real processing; no card data stored. | Master prompt M6, 19 | Approved |
| BR-BIL-06 | A payment cannot exceed the outstanding balance. | Master prompt M6 | Approved |
| BR-BIL-07 | Invoice states: Draft, Issued, PartiallyPaid, Paid, Voided; an Issued invoice is immutable and can only be voided by an Admin with a reason. | ASSUMPTION A27 | Assumption - default applies; confirm |
| BR-BIL-08 | A refund needs a reason, cannot exceed the amount paid, and must be approved by an Admin different from the requester. | Master prompt M6 | Approved |
| BR-BIL-09 | Simulated card payments are labelled SIMULATED in UI and printouts. | Master prompt 19 | Approved |

## Inventory

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-INV-01 | Stock can never be negative. | Master prompt G-10 | Approved |
| BR-INV-02 | Expired batches (expiry date today or earlier) cannot be received or dispensed; dispensing uses the earliest-expiry batch first. | Master prompt G-10; A28 | Approved; FEFO assumption |
| BR-INV-03 | Dispensing requires a prescription line and decrements stock. | Master prompt M7 | Approved |
| BR-INV-04 | Stock adjustments require a reason and are recorded in a ledger. | Master prompt M7 | Approved |
| BR-INV-05 | Each item has a reorder level; the near-expiry window is configurable (default 30 days). | ASSUMPTION A29 | Assumption - default applies |
| BR-INV-06 | Controlled-flagged items cannot be dispensed in the MVP. | Master prompt CQ-011 | Approved |
| BR-INV-07 | Dispensed quantity cannot exceed the prescribed quantity. | ASSUMPTION A30 | Assumption - default applies |

## Reports

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-RPT-01 | Reports follow RBAC and minimum necessary. | Master prompt M8 | Approved |
| BR-RPT-02 | Report export and print require permission and are audited. | Master prompt G-04 | Approved |
| BR-RPT-03 | Reports read data through owning modules' public interfaces only. | Master prompt 4 | Approved |
| BR-RPT-04 | Reports are aggregate by default and show PHI only where the role needs it. | Master prompt G-03 | Approved |

## Settings & Backup

| ID | Rule | Source | Status |
|----|------|--------|--------|
| BR-SET-01 | Only Admins change settings; every change is audited. | Master prompt M10 | Approved |
| BR-SET-02 | Backups are encrypted and checksum-verified; the key is stored outside the repository. | Master prompt G-05 | Approved |
| BR-SET-03 | Restore requires Admin confirmation, verifies the checksum and creates a pre-restore backup. | Master prompt M10 | Approved |
| BR-SET-04 | Retention is configurable (default 10 years); no automatic purge exists in the MVP; documentation minimum is 6 years. | CQ-012 | Approved default |
| BR-SET-05 | Disabling a module hides it but never deletes its data; AUT, AUD and SET cannot be disabled. | Master prompt M10 | Approved |
| BR-SET-06 | PHI columns are encrypted with AES-256-GCM; the app refuses to start if the key is missing. | Master prompt 13 | Approved |
