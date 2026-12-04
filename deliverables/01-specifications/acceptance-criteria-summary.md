# Acceptance criteria summary

Full text: [`specs/ba/acceptance-criteria.md`](../../specs/ba/acceptance-criteria.md) (Given-When-Then, status DRAFT v0.1). The file contains **210 acceptance criteria** for 65 stories, so every one of the 65 stories has at least one AC (minimum 1, maximum 5 per story). IDs have the form `AC-<MOD>-NNN-n`, where `NNN` is the story number and `n` the running number inside the story. Each AC names, in brackets, the type and the test case ID the Business Analyst expected to realise it.

## Count per module and type

| Module | Stories | ACs | Positive | Negative | Boundary | Security | ACs per story |
|---|---|---|---|---|---|---|---|
| M1 Authentication & Users (AUT) | 6 | 27 | 10 | 8 | 4 | 5 | 4.5 |
| M2 Patients (PAT) | 8 | 28 | 15 | 8 | 2 | 3 | 3.5 |
| M3 Appointments (APT) | 6 | 21 | 9 | 11 | 1 | 0 | 3.5 |
| M4 Clinical Visits (VIS) | 6 | 17 | 7 | 7 | 1 | 2 | 2.8 |
| M5 Prescriptions & Lab orders (RX) | 5 | 14 | 7 | 5 | 1 | 1 | 2.8 |
| M6 Billing & Invoicing (BIL) | 7 | 24 | 12 | 8 | 3 | 1 | 3.4 |
| M7 Inventory / Pharmacy (INV) | 5 | 17 | 7 | 8 | 2 | 0 | 3.4 |
| M8 Reports & Dashboard (RPT) | 5 | 11 | 6 | 1 | 2 | 2 | 2.2 |
| M9 Audit & Compliance (AUD) | 4 | 15 | 6 | 4 | 2 | 3 | 3.8 |
| M10 Settings & Backup (SET) | 6 | 17 | 8 | 7 | 0 | 2 | 2.8 |
| Technical stories (TS) | 7 | 19 | 9 | 6 | 2 | 2 | 2.7 |
| **Total** | 65 | 210 | 96 | 73 | 20 | 21 | 3.2 |

## Examples

One example per type from different modules (first match found by script, text shortened to the first 230 characters).

| AC ID | Type | Story | Given / When / Then |
|---|---|---|---|
| AC-AUT-001-1 | Positive | Login and logout | Given an active user with valid credentials, when the user submits the login form, then the user lands on their role home page and a login event is audited. |
| AC-AUD-001-3 | Negative | Record audit events for every PHI/auth action | Given any audit entry, when its details are inspected, then no PHI values, passwords or tokens are present, only ids and field names. |
| AC-PAT-001-3 | Boundary | Register patient | Given date of birth equal to today, tomorrow, and 121 years ago, when each is submitted, then today is accepted, tomorrow and 121 years ago are rejected. |
| AC-VIS-003-2 | Security | Clinical notes | Given a Nurse session, when clinical-note writing is attempted, then the response is 403 while vitals entry still works. |
| AC-SET-006-3 | Positive | Retention settings | Given retention is configured, when time passes, then no automatic purge occurs in the MVP. |
| AC-RPT-002-2 | Negative | Appointment and patient reports | Given an end date before the start date, when the report is run, then it is rejected with a message. |
| AC-INV-004-5 | Boundary | Dispense against prescription | Given a quantity equal to the remaining stock, when it is dispensed, then stock becomes 0 and is not negative. |
| AC-BIL-006-3 | Security | Refund with reason and approval | Given a Billing Clerk, when the clerk tries to approve their own request, then it is rejected. |

## Observations

- The 7 technical stories carry 19 of the 210 criteria; the other 191 belong to the 58 application stories.
- Each AC references one TC ID. 11 of those IDs do not exist in `testing/test-cases/` and 47 exist but describe another story. This ID drift is analysed in `../03-traceability/coverage-summary.md`; the trace from story to test case does not depend on it.
- Criteria are written before the test cases; the test-case files themselves state an older AC convention (`-1` success, `-2` negative, `-3` boundary).
