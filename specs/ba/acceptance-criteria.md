# Acceptance Criteria

Status: DRAFT v0.1 (pending Gate 2) · Format: Given-When-Then · Each AC maps to one or more test cases (TC) that the Tester details in `testing/test-cases/`; the case file column "Story / Req" is the source of truth for ownership. Re-run `deliverables/03-traceability/tools/build-rtm.mjs` to verify.

Type legend: Positive, Negative, Boundary, Security.

## TS-001 Repo, tooling, lint (naming rules), formatting, hooks

- **AC-TS-001-1** (Positive, TC-TS-002) — Given a function declared with a camelCase name, when lint runs, then the build fails with a naming-rule error.
- **AC-TS-001-2** (Positive, TC-TS-019) — Given a variable declared in PascalCase, when lint runs, then the build fails with a naming-rule error.
- **AC-TS-001-3** (Security, TC-TS-020) — Given a staged file containing a secret-like string, when a commit is attempted, then the pre-commit hook blocks the commit.

## TS-002 Module loader with fault-isolation boundary + dependency checks

- **AC-TS-002-1** (Positive, TC-TS-021) — Given a module whose load function throws, when the application starts, then the error is logged, that module is marked degraded, and all other modules respond normally.
- **AC-TS-002-2** (Negative, TC-TS-005) — Given module A importing an internal file of module B, when the dependency check runs, then the check fails and names the offending import.
- **AC-TS-002-3** (Negative, TC-TS-022) — Given a circular dependency between two modules, when the dependency check runs, then the check fails.

## TS-003 One-click launcher, health endpoint, port auto-pick

- **AC-TS-003-1** (Positive, TC-TS-006) — Given setup has been completed, when start-clinic.bat is run, then one process starts, GET /api/health returns 200, and the default browser opens the login page within 5 seconds.
- **AC-TS-003-2** (Boundary, TC-TS-007) — Given the default port is in use, when the launcher starts, then the next free port is chosen and printed in the console.
- **AC-TS-003-3** (Negative, TC-TS-023) — Given the application is already running, when the launcher is run again, then no second instance starts and the existing URL is opened.

## TS-004 Synthetic data generator and seed scripts

- **AC-TS-004-1** (Positive, TC-TS-009) — Given an empty database, when the seed script runs with a fixed seed value, then the same fictional dataset (including one demo user per role) is created every time.
- **AC-TS-004-2** (Negative, TC-TS-010) — Given the dataset is inspected, when names, phones and addresses are checked, then all values come from fictional generators and none match real-person data sources.

## TS-005 CI skeleton (lint, build, tests, audit, secret scan)

- **AC-TS-005-1** (Positive, TC-TS-011) — Given a clean commit, when the workflow runs, then all stages pass and the test report is stored as an artifact.
- **AC-TS-005-2** (Negative, TC-TS-024) — Given a commit with a lint error, when the workflow runs, then the workflow fails at the lint stage and does not deploy anything.

## TS-006 UI shell and design system (tokens, layout, motion rules)

- **AC-TS-006-1** (Positive, TC-TS-015) — Given the shell is open, when a user navigates between pages, then transitions last between 150 and 250 ms and never block input.
- **AC-TS-006-2** (Boundary, TC-TS-014) — Given the operating system has reduced motion enabled, when the shell is open, then animations are disabled or reduced to instant changes.
- **AC-TS-006-3** (Security, TC-TS-025) — Given the shell pages, when an automated axe scan runs, then there are no critical or serious WCAG 2.1 AA violations.

## TS-007 Playwright framework base: POM base classes, DataProvider, data.json schema

- **AC-TS-007-1** (Positive, TC-TS-016, TC-TS-018) — Given testing/automation/testdata/data.json is valid, when a test reads the base URL and demo credentials, then they come from DataProvider and no value is hard-coded in specs or page objects.
- **AC-TS-007-2** (Negative, TC-TS-017) — Given data.json is missing a required key, when the test run starts, then it fails fast with a message naming the missing key.
- **AC-TS-007-3** (Positive, TC-TS-026) — Given the baseUrl value in data.json is changed, when the suite runs, then all tests use the new value without any other edit.

## US-AUT-001 Login and logout

- **AC-AUT-001-1** (Positive, TC-AUT-001) — Given an active user with valid credentials, when the user submits the login form, then the user lands on their role home page and a login event is audited.
- **AC-AUT-001-2** (Negative, TC-AUT-002) — Given a wrong password, when the user submits the login form, then a generic message 'Invalid username or password' is shown without revealing which field was wrong, and the failure is audited.
- **AC-AUT-001-3** (Negative, TC-AUT-029) — Given a deactivated user, when the user logs in with correct credentials, then login is rejected with the same generic message.
- **AC-AUT-001-4** (Positive, TC-AUT-004) — Given a logged-in user, when the user chooses Log out, then the session is invalidated and the browser Back button does not reveal protected pages.

## US-AUT-002 Role-based access control (server-side)

- **AC-AUT-002-1** (Positive, TC-AUT-030) — Given a Doctor session, when the Doctor requests a patient's visits via the API, then the response is 200.
- **AC-AUT-002-2** (Security, TC-AUT-031) — Given a Receptionist session, when the Receptionist calls a clinical-notes endpoint directly, bypassing the UI, then the response is 403 and the denied attempt is audited.
- **AC-AUT-002-3** (Security, TC-AUT-009) — Given no session, when a protected endpoint is called, then the response is 401.
- **AC-AUT-002-4** (Positive, TC-AUT-006) — Given a signed-in user, when the menu is rendered, then only items permitted for the role are shown.
- **AC-AUT-002-5** (Security, TC-AUT-032) — Given a newly added endpoint without a permission mapping, when it is called by any role, then it is denied by default.

## US-AUT-003 User management (create, edit, deactivate, reset)

- **AC-AUT-003-1** (Positive, TC-AUT-010) — Given an Admin session, when the Admin creates a user with unique username, role and temporary password, then the user appears in the list and the creation is audited.
- **AC-AUT-003-2** (Negative, TC-AUT-011) — Given an existing username, when the Admin creates another user with that username, then creation is rejected with a field error.
- **AC-AUT-003-3** (Negative, TC-AUT-033) — Given only one active Admin exists, when the Admin tries to deactivate that account, then the action is rejected.
- **AC-AUT-003-4** (Positive, TC-AUT-013) — Given a staff user, when the Admin resets the password, then a temporary password is shown once and the old password stops working.
- **AC-AUT-003-5** (Security, TC-AUT-014) — Given a non-Admin session, when user-management endpoints are called, then the response is 403.

## US-AUT-004 Password policy and change password

- **AC-AUT-004-1** (Positive, TC-AUT-016) — Given a logged-in user who knows the current password, when the user submits a new password of 12 or more characters that meets policy, then the password is changed and the change is audited.
- **AC-AUT-004-2** (Negative, TC-AUT-018) — Given a new password shorter than 12 characters, when the user submits it, then a field error states the rule.
- **AC-AUT-004-3** (Negative, TC-AUT-017) — Given a new password found on the common-password blocklist, when the user submits it, then it is rejected with an explanation.
- **AC-AUT-004-4** (Negative, TC-AUT-019) — Given a wrong current password, when the user submits the change, then it is rejected and counted as a failed attempt.
- **AC-AUT-004-5** (Boundary, TC-AUT-018) — Given password lengths of 11, 12 and 128 characters, when each is submitted, then 11 is rejected, 12 and 128 are accepted.

## US-AUT-005 Lockout after failed attempts and inactivity logout

- **AC-AUT-005-1** (Positive, TC-AUT-021) — Given 5 consecutive failed logins for a user (default limit), when a 6th attempt is made with the correct password, then the account is locked for the configured period, a lock message is shown, and the lock is audited.
- **AC-AUT-005-2** (Boundary, TC-AUT-023) — Given 4 failed logins, when a correct login follows, then login succeeds and the failure counter resets.
- **AC-AUT-005-3** (Positive, TC-AUT-024) — Given a user idle longer than the timeout (default 15 minutes), when the next action is attempted, then the session is ended and the user is redirected to login with a timeout message.
- **AC-AUT-005-4** (Boundary, TC-AUT-034) — Given a user active before the timeout elapses, when the user continues working, then the idle timer is extended.

## US-AUT-006 Break-glass emergency access

- **AC-AUT-006-1** (Positive, TC-AUT-025, TC-AUT-028) — Given a Doctor and a restricted patient record, when the Doctor activates break-glass with a reason, then access is granted for the configured time, the event is flagged in the audit log, and a review item is created for the Admin.
- **AC-AUT-006-2** (Negative, TC-AUT-026) — Given break-glass is activated, when the reason is empty, then activation is blocked.
- **AC-AUT-006-3** (Security, TC-AUT-027) — Given a Receptionist session, when break-glass is attempted, then it is denied with 403.
- **AC-AUT-006-4** (Boundary, TC-AUT-035) — Given the break-glass time window ends, when the user requests the record again, then access is revoked.

## US-AUD-001 Record audit events for every PHI/auth action

- **AC-AUD-001-1** (Positive, TC-AUD-002) — Given a user opens a patient record, when the record is displayed, then an audit entry stores user, role, action READ, entity, entity id, timestamp and source.
- **AC-AUD-001-2** (Positive, TC-AUD-001) — Given a failed login, when it occurs, then an audit entry is recorded without the attempted password.
- **AC-AUD-001-3** (Negative, TC-AUD-003, TC-AUD-005) — Given any audit entry, when its details are inspected, then no PHI values, passwords or tokens are present, only ids and field names.
- **AC-AUD-001-4** (Negative, TC-AUD-015) — Given the audit write fails, when a PHI action is attempted, then the action is rejected and no unaudited PHI access occurs.
- **AC-AUD-001-5** (Security, TC-AUD-004) — Given the audit table, when an UPDATE or DELETE is attempted through the application, then it is refused.

## US-AUD-002 Audit viewer with filters

- **AC-AUD-002-1** (Positive, TC-AUD-006) — Given audit entries exist, when the Admin filters by user and date range, then only matching entries are listed with 50 per page.
- **AC-AUD-002-2** (Security, TC-AUD-007) — Given a non-Admin session, when the audit viewer endpoint is called, then the response is 403.
- **AC-AUD-002-3** (Boundary, TC-AUD-008) — Given a filter that matches nothing, when it is applied, then an empty state is shown.
- **AC-AUD-002-4** (Positive, TC-AUD-016) — Given the Admin opens the audit viewer, when the page loads, then the viewing itself is recorded in the audit log.

## US-AUD-003 Audit integrity verification (hash chain)

- **AC-AUD-003-1** (Positive, TC-AUD-009) — Given an untouched audit log, when the Admin runs verification, then the result is 'Chain valid' with the number of entries checked.
- **AC-AUD-003-2** (Negative, TC-AUD-010) — Given an audit row altered directly in the database, when verification runs, then the first broken entry id is reported.
- **AC-AUD-003-3** (Boundary, TC-AUD-011) — Given an empty audit log, when verification runs, then the result is valid with zero entries.

## US-AUD-004 Audit export (permission-gated, audited)

- **AC-AUD-004-1** (Positive, TC-AUD-012) — Given filtered audit results, when the Admin exports with a reason, then a CSV downloads and the export is audited with the reason.
- **AC-AUD-004-2** (Negative, TC-AUD-014) — Given the reason field is empty, when export is requested, then it is blocked with a field error.
- **AC-AUD-004-3** (Security, TC-AUD-013) — Given a non-Admin session, when export is requested, then the response is 403.

## US-PAT-001 Register patient

- **AC-PAT-001-1** (Positive, TC-PAT-001, TC-PAT-005) — Given valid required fields (first name, last name, date of birth, sex, phone), when the Receptionist saves, then the patient is created with an automatic unique MRN and the creation is audited.
- **AC-PAT-001-2** (Negative, TC-PAT-002) — Given a required field is missing, when the Receptionist saves, then field-level errors identify each missing field.
- **AC-PAT-001-3** (Boundary, TC-PAT-004) — Given date of birth equal to today, tomorrow, and 121 years ago, when each is submitted, then today is accepted, tomorrow and 121 years ago are rejected.
- **AC-PAT-001-4** (Negative, TC-PAT-003) — Given a phone number that is not a valid 10-digit US number, when it is submitted, then it is rejected with a format message.

## US-PAT-002 Search patients

- **AC-PAT-002-1** (Positive, TC-PAT-006) — Given patients exist, when a partial last name is entered, then matching patients are listed within the search time budget.
- **AC-PAT-002-2** (Positive, TC-PAT-006) — Given an exact MRN, when it is searched, then exactly that patient is returned.
- **AC-PAT-002-3** (Negative, TC-PAT-007) — Given no match, when a search is run, then an empty state is shown.
- **AC-PAT-002-4** (Security, TC-PAT-009) — Given a search term containing SQL special characters, when it is submitted, then it is treated as plain text and no error or data leak occurs.
- **AC-PAT-002-5** (Positive, TC-PAT-028) — Given any search, when it completes, then a SEARCH audit event is recorded without the search term values.

## US-PAT-003 Edit patient with change history

- **AC-PAT-003-1** (Positive, TC-PAT-010) — Given an existing patient, when the phone number is edited and saved, then the change is stored and history lists field name, user and time.
- **AC-PAT-003-2** (Negative, TC-PAT-029) — Given the MRN field, when an edit is attempted, then MRN stays read-only.
- **AC-PAT-003-3** (Negative, TC-PAT-030) — Given two users editing the same patient, when the second saves stale data, then a conflict message is shown and nothing is overwritten.

## US-PAT-004 Duplicate patient detection

- **AC-PAT-004-1** (Positive, TC-PAT-013, TC-PAT-015) — Given an existing patient with the same last name and date of birth, when a new patient is registered with the same values, then a warning lists possible matches and the Receptionist must give a reason to continue.
- **AC-PAT-004-2** (Negative, TC-PAT-031) — Given no matching patient, when registration is saved, then no warning is shown.
- **AC-PAT-004-3** (Boundary, TC-PAT-014) — Given the same last name but a different date of birth, when registration is saved, then no duplicate warning is shown.

## US-PAT-005 Allergies and chronic conditions

- **AC-PAT-005-1** (Positive, TC-PAT-016) — Given an existing patient, when an allergy (substance and reaction text) is added, then it appears on the patient banner and the change is audited.
- **AC-PAT-005-2** (Positive, TC-PAT-032) — Given a patient with no allergies, when 'No known allergies' is explicitly marked, then the banner shows that status.
- **AC-PAT-005-3** (Negative, TC-PAT-033) — Given an allergy with an empty substance, when it is saved, then it is rejected with a field error.
- **AC-PAT-005-4** (Positive, TC-PAT-019) — Given an existing allergy, when it is removed, then it is soft-removed and remains in history.

## US-PAT-006 Deactivate/reactivate patient (soft)

- **AC-PAT-006-1** (Positive, TC-PAT-020, TC-PAT-021) — Given an active patient with no future appointments, when the Admin deactivates, then the patient is hidden from default search, cannot be booked, and all data is preserved.
- **AC-PAT-006-2** (Positive, TC-PAT-020) — Given a deactivated patient, when the Admin reactivates, then the patient is searchable and bookable again.
- **AC-PAT-006-3** (Negative, TC-PAT-034) — Given a patient with future appointments, when deactivation is attempted, then it is blocked until those appointments are cancelled.
- **AC-PAT-006-4** (Security, TC-PAT-035) — Given a non-Admin session, when deactivation is called, then the response is 403.

## US-PAT-007 Privacy notice acknowledgment record

- **AC-PAT-007-1** (Positive, TC-PAT-023) — Given a patient, when acknowledgment is recorded with notice version, then date, staff member and notice version are stored and audited.
- **AC-PAT-007-2** (Positive, TC-PAT-036) — Given a patient without an acknowledgment, when the record is opened, then a 'Notice not acknowledged' banner is shown but work is not blocked.

## US-PAT-008 PHI masking by role

- **AC-PAT-008-1** (Positive, TC-PAT-025) — Given a Billing Clerk session, when the patient list is requested, then only fields permitted for that role are returned and phone is masked.
- **AC-PAT-008-2** (Positive, TC-PAT-037) — Given a Doctor session, when the patient is opened, then full clinical and demographic data is shown.
- **AC-PAT-008-3** (Security, TC-PAT-038) — Given a masked field, when the API response is inspected, then the hidden value is absent from the response and not merely hidden by CSS.

## US-APT-001 Doctor schedules and availability

- **AC-APT-001-1** (Positive, TC-APT-001, TC-APT-004) — Given a doctor, when the Admin sets weekly availability and a time-off block, then available slots follow the configured slot length.
- **AC-APT-001-2** (Negative, TC-APT-003) — Given an availability block whose end is before its start, when it is saved, then it is rejected with a field error.
- **AC-APT-001-3** (Negative, TC-APT-002) — Given two overlapping availability blocks, when they are saved, then the second is rejected.

## US-APT-002 Book appointment

- **AC-APT-002-1** (Positive, TC-APT-005) — Given an active patient and a free slot within availability, when the Receptionist books, then the appointment is Scheduled and audited.
- **AC-APT-002-2** (Negative, TC-APT-006) — Given a slot in the past, when booking is attempted, then it is rejected.
- **AC-APT-002-3** (Negative, TC-APT-023) — Given a deactivated patient, when booking is attempted, then it is rejected.
- **AC-APT-002-4** (Negative, TC-APT-007) — Given a slot outside the doctor's availability, when booking is attempted, then it is rejected.

## US-APT-003 Reschedule and cancel appointment

- **AC-APT-003-1** (Positive, TC-APT-009) — Given a Scheduled appointment, when it is rescheduled to a free slot, then the new time is saved and the old time is kept in history.
- **AC-APT-003-2** (Positive, TC-APT-010, TC-APT-011) — Given a Scheduled appointment, when it is cancelled with a reason, then the status becomes Cancelled and the slot is freed.
- **AC-APT-003-3** (Negative, TC-APT-024) — Given a Completed appointment, when cancellation is attempted, then it is rejected.

## US-APT-004 Conflict prevention

- **AC-APT-004-1** (Negative, TC-APT-013, TC-APT-015) — Given a booked slot, when a second booking for the same doctor and time is submitted, including a concurrent request, then the second booking is rejected with a clear message.
- **AC-APT-004-2** (Negative, TC-APT-014) — Given a patient with an appointment at 10:00, when the patient is booked with another doctor at an overlapping time, then the booking is rejected.
- **AC-APT-004-3** (Boundary, TC-APT-025) — Given adjacent back-to-back slots, when both are booked, then both are accepted.

## US-APT-005 Walk-in check-in and daily queue

- **AC-APT-005-1** (Positive, TC-APT-017, TC-APT-018) — Given a patient without an appointment, when the Receptionist checks them in as a walk-in, then a Checked-in entry appears in the queue ordered by arrival.
- **AC-APT-005-2** (Positive, TC-APT-016) — Given a Scheduled appointment today, when the patient is checked in, then the status becomes Checked-in.
- **AC-APT-005-3** (Positive, TC-APT-026) — Given the queue board is open, when the data changes, then the board refreshes automatically within 30 seconds.
- **AC-APT-005-4** (Negative, TC-APT-019) — Given a Cancelled appointment, when check-in is attempted, then it is rejected.

## US-APT-006 Status flow and no-show marking

- **AC-APT-006-1** (Positive, TC-APT-020) — Given an appointment, when statuses move Scheduled to Checked-in to In-consultation to Completed, then each allowed transition succeeds and is audited.
- **AC-APT-006-2** (Negative, TC-APT-021) — Given a Completed appointment, when a change back to Scheduled is attempted, then it is rejected.
- **AC-APT-006-3** (Positive, TC-APT-022) — Given a Scheduled appointment whose start time has passed, when it is marked No-show, then the status becomes No-show.
- **AC-APT-006-4** (Negative, TC-APT-022) — Given a Scheduled appointment before its start time, when No-show is attempted, then it is rejected.

## US-VIS-001 Start visit and record vitals

- **AC-VIS-001-1** (Positive, TC-VIS-001) — Given a Checked-in patient, when a Nurse starts the visit and enters vitals, then the vitals are saved and the appointment becomes In-consultation.
- **AC-VIS-001-2** (Negative, TC-VIS-002) — Given a vitals value outside the configured plausibility limits, when it is saved, then it is rejected with a message stating the allowed range.
- **AC-VIS-001-3** (Boundary, TC-VIS-002) — Given a vitals value exactly at a configured limit, when it is saved, then the limit value is accepted and one unit beyond is rejected.

## US-VIS-002 Diagnosis using local ICD-10 subset

- **AC-VIS-002-1** (Positive, TC-VIS-005) — Given an open visit, when the Doctor searches by code or text and adds a diagnosis, then it is attached to the visit.
- **AC-VIS-002-2** (Negative, TC-VIS-006) — Given a code not in the local list, when it is typed freely, then it is rejected.
- **AC-VIS-002-3** (Positive, TC-VIS-007) — Given several diagnoses, when they are added, then one can be marked primary.

## US-VIS-003 Clinical notes

- **AC-VIS-003-1** (Positive, TC-VIS-008) — Given an open visit, when the Doctor enters notes, then a draft is saved automatically and each save is audited.
- **AC-VIS-003-2** (Security, TC-VIS-019) — Given a Nurse session, when clinical-note writing is attempted, then the response is 403 while vitals entry still works.
- **AC-VIS-003-3** (Negative, TC-VIS-020) — Given chief complaint empty, when the Doctor tries to sign later, then the sign action reports the missing field.

## US-VIS-004 Sign and lock note

- **AC-VIS-004-1** (Positive, TC-VIS-011) — Given a completed draft, when the authoring Doctor signs, then the note is locked with timestamp, the visit becomes Signed, the appointment becomes Completed, and signing is audited.
- **AC-VIS-004-2** (Negative, TC-VIS-021) — Given a different Doctor, when signing is attempted, then it is rejected.
- **AC-VIS-004-3** (Negative, TC-VIS-012) — Given a signed note, when an edit is attempted through the UI or API, then it is rejected.

## US-VIS-005 Addendum to signed note

- **AC-VIS-005-1** (Positive, TC-VIS-014) — Given a signed note, when the Doctor adds an addendum, then it is stored with author and date and the original text is unchanged.
- **AC-VIS-005-2** (Negative, TC-VIS-022) — Given an empty addendum, when it is saved, then it is rejected.
- **AC-VIS-005-3** (Negative, TC-VIS-015) — Given an unsigned note, when an addendum is attempted, then it is rejected and normal editing is used.

## US-VIS-006 Patient visit history view

- **AC-VIS-006-1** (Positive, TC-VIS-017) — Given a patient with prior visits, when a Doctor opens history, then visits are listed newest first and the access is audited.
- **AC-VIS-006-2** (Security, TC-VIS-023) — Given a Billing Clerk session, when visit history is requested, then the response is 403.

## US-RX-001 Create prescription

- **AC-RX-001-1** (Positive, TC-RX-001) — Given an open visit, when the Doctor adds lines selecting drugs from the catalogue, then the prescription is saved and audited.
- **AC-RX-001-2** (Negative, TC-RX-002) — Given a line missing dose, when it is saved, then it is rejected with a field error.
- **AC-RX-001-3** (Negative, TC-RX-016) — Given a drug flagged controlled, when it is added, then it is blocked with a message that controlled-substance prescribing is not supported.
- **AC-RX-001-4** (Boundary, TC-RX-003) — Given duration, when values of 0, 1 and above the configured maximum are entered, then 0 and above-maximum are rejected, 1 is accepted.

## US-RX-002 Allergy and duplicate-therapy warning (advisory)

- **AC-RX-002-1** (Positive, TC-RX-005, TC-RX-006) — Given a patient allergy matching the prescribed drug name, when the line is added, then a warning is shown and the Doctor must acknowledge with a reason to continue, and the acknowledgment is audited.
- **AC-RX-002-2** (Positive, TC-RX-007) — Given the same drug active for the patient, when it is added again, then a duplicate-therapy warning is shown.
- **AC-RX-002-3** (Negative, TC-RX-008) — Given no match, when a line is added, then no warning is shown.

## US-RX-003 Print prescription

- **AC-RX-003-1** (Positive, TC-RX-009, TC-RX-010) — Given a saved prescription, when print is chosen, then the page includes clinic profile, patient, doctor, lines, date and the text 'Printed copy - not transmitted electronically', and the print is audited.
- **AC-RX-003-2** (Security, TC-RX-017) — Given a Billing Clerk session, when print is requested, then the response is 403.

## US-RX-004 Create lab order

- **AC-RX-004-1** (Positive, TC-RX-011) — Given an open visit, when the Doctor selects a test from the configured lab test list, then the lab order is saved.
- **AC-RX-004-2** (Negative, TC-RX-012) — Given no test selected, when the order is saved, then it is rejected.

## US-RX-005 Enter lab result

- **AC-RX-005-1** (Positive, TC-RX-013) — Given a lab order, when a Nurse enters value, unit, reference-range text and abnormal flag, then the result is saved with timestamp and user.
- **AC-RX-005-2** (Negative, TC-RX-014) — Given a result for a non-existent order, when it is submitted, then it is rejected.
- **AC-RX-005-3** (Positive, TC-RX-018) — Given a saved result, when it is corrected, then the previous value is kept in history.

## US-BIL-001 Service and price catalogue

- **AC-BIL-001-1** (Positive, TC-BIL-001) — Given an authorized user, when a service with name, unique code and price in cents is added, then it is saved.
- **AC-BIL-001-2** (Negative, TC-BIL-002) — Given a negative price, when it is saved, then it is rejected.
- **AC-BIL-001-3** (Negative, TC-BIL-004) — Given a duplicate service code, when it is saved, then it is rejected.
- **AC-BIL-001-4** (Positive, TC-BIL-026) — Given a service used on past invoices, when it is deactivated, then past invoices are unchanged.

## US-BIL-002 Create invoice from visit

- **AC-BIL-002-1** (Positive, TC-BIL-006) — Given a Signed visit, when the Billing Clerk creates an invoice and adds services, then a Draft invoice is created and can be issued.
- **AC-BIL-002-2** (Negative, TC-BIL-007) — Given an unsigned visit, when invoice creation is attempted, then it is rejected.
- **AC-BIL-002-3** (Negative, TC-BIL-008) — Given a visit that already has an invoice, when a second invoice is created, then it is rejected.
- **AC-BIL-002-4** (Positive, TC-BIL-027) — Given an Issued invoice, when an edit is attempted, then it is rejected; only Admin can void it.

## US-BIL-003 Discounts and tax

- **AC-BIL-003-1** (Positive, TC-BIL-010, TC-BIL-013) — Given an invoice with a subtotal, when a discount is applied then the configured tax, then the total is computed in integer cents with half-up rounding.
- **AC-BIL-003-2** (Negative, TC-BIL-011) — Given a discount greater than the subtotal, when it is applied, then it is rejected.
- **AC-BIL-003-3** (Boundary, TC-BIL-011) — Given a 100 percent discount, when it is applied, then the total is 0.
- **AC-BIL-003-4** (Boundary, TC-BIL-028) — Given a tax rate of 0, when the invoice is totalled, then no tax is added.

## US-BIL-004 Record payment (cash / simulated card)

- **AC-BIL-004-1** (Positive, TC-BIL-014) — Given an Issued invoice, when a cash payment equal to the balance is recorded, then the invoice becomes Paid and a receipt number is created.
- **AC-BIL-004-2** (Positive, TC-BIL-015) — Given an Issued invoice, when a simulated card payment is approved, then the payment is labelled SIMULATED and no card number is stored.
- **AC-BIL-004-3** (Negative, TC-BIL-016) — Given a payment above the balance, when it is submitted, then it is rejected.
- **AC-BIL-004-4** (Negative, TC-BIL-029) — Given a simulated decline, when the payment is submitted, then the balance is unchanged and a clear message is shown.

## US-BIL-005 Partial payments and outstanding balance

- **AC-BIL-005-1** (Positive, TC-BIL-018) — Given an invoice of 100.00, when a payment of 40.00 is recorded, then the balance is 60.00 and the status is PartiallyPaid.
- **AC-BIL-005-2** (Positive, TC-BIL-030) — Given invoices with balances, when the outstanding list is opened, then they are listed with balance amounts.
- **AC-BIL-005-3** (Boundary, TC-BIL-019, TC-BIL-020) — Given a final payment equal to the remaining balance, when it is recorded, then the status becomes Paid.

## US-BIL-006 Refund with reason and approval

- **AC-BIL-006-1** (Positive, TC-BIL-021) — Given a paid invoice, when the Billing Clerk requests a refund with a reason and the Admin approves, then a refund record is created and the balance is updated.
- **AC-BIL-006-2** (Negative, TC-BIL-022) — Given a refund above the amount paid, when it is requested, then it is rejected.
- **AC-BIL-006-3** (Security, TC-BIL-023) — Given a Billing Clerk, when the clerk tries to approve their own request, then it is rejected.

## US-BIL-007 Print invoice and receipt

- **AC-BIL-007-1** (Positive, TC-BIL-024) — Given an Issued invoice, when print is chosen, then the page shows clinic profile, line items, totals and, for card payments, a SIMULATED label.
- **AC-BIL-007-2** (Positive, TC-BIL-031) — Given a Draft invoice, when print is chosen, then a DRAFT mark is shown.

## US-INV-001 Manage inventory items

- **AC-INV-001-1** (Positive, TC-INV-001) — Given an item with name, form, unit and reorder level, when it is saved, then it is listed.
- **AC-INV-001-2** (Negative, TC-INV-002) — Given a duplicate name and form, when it is saved, then it is rejected.
- **AC-INV-001-3** (Positive, TC-INV-019) — Given an item, when it is deactivated, then it cannot be prescribed but history is kept.

## US-INV-002 Batches and expiry

- **AC-INV-002-1** (Positive, TC-INV-004) — Given an item, when a batch with number, expiry and quantity is received, then stock increases.
- **AC-INV-002-2** (Negative, TC-INV-005) — Given an expiry date in the past, when a batch is received, then it is rejected.
- **AC-INV-002-3** (Boundary, TC-INV-006) — Given an expiry date equal to today, when a batch is received, then it is treated as expired and rejected.

## US-INV-003 Stock in and adjustment with reason

- **AC-INV-003-1** (Positive, TC-INV-007, TC-INV-008) — Given stock movement, when stock-in or an adjustment is recorded, then a ledger row shows quantity, reason, user and time.
- **AC-INV-003-2** (Negative, TC-INV-009) — Given an adjustment without a reason, when it is saved, then it is rejected.
- **AC-INV-003-3** (Negative, TC-INV-009) — Given an adjustment that makes stock negative, when it is saved, then it is rejected.

## US-INV-004 Dispense against prescription

- **AC-INV-004-1** (Positive, TC-INV-010) — Given a prescription line and sufficient stock, when the Pharmacist dispenses, then stock decreases from the earliest-expiry batch and a dispensation is recorded linked to the prescription.
- **AC-INV-004-2** (Negative, TC-INV-011) — Given only expired batches remain, when dispensing is attempted, then it is blocked.
- **AC-INV-004-3** (Negative, TC-INV-012) — Given insufficient stock, when dispensing is attempted, then it is blocked with a shortage message.
- **AC-INV-004-4** (Negative, TC-INV-020) — Given a controlled-flagged item, when dispensing is attempted, then it is blocked.
- **AC-INV-004-5** (Boundary, TC-INV-014) — Given a quantity equal to the remaining stock, when it is dispensed, then stock becomes 0 and is not negative.

## US-INV-005 Low-stock and near-expiry alerts

- **AC-INV-005-1** (Positive, TC-INV-016) — Given an item below its reorder level, when the alerts list is opened, then the item is listed.
- **AC-INV-005-2** (Positive, TC-INV-017) — Given a batch expiring within the configured window, when the alerts list is opened, then the batch is flagged.
- **AC-INV-005-3** (Negative, TC-INV-018) — Given no alerts, when the alerts list is opened, then an empty state is shown.

## US-RPT-001 Role-based dashboards

- **AC-RPT-001-1** (Positive, TC-RPT-001) — Given each role, when its home page loads, then role-specific widgets are shown (e.g. Receptionist: today's appointments, Doctor: my queue, Billing: outstanding, Pharmacist: alerts, Admin: overview).
- **AC-RPT-001-2** (Security, TC-RPT-002) — Given a widget, when data is requested by an unauthorized role, then the API returns 403.
- **AC-RPT-001-3** (Boundary, TC-RPT-012) — Given 25 concurrent users, when dashboards load, then p95 is under 500 ms.

## US-RPT-002 Appointment and patient reports

- **AC-RPT-002-1** (Positive, TC-RPT-003) — Given a date range, when the report is run, then counts by status and new patients are shown.
- **AC-RPT-002-2** (Negative, TC-RPT-013) — Given an end date before the start date, when the report is run, then it is rejected with a message.

## US-RPT-003 Revenue and outstanding-invoice reports

- **AC-RPT-003-1** (Positive, TC-RPT-005) — Given payments in a range, when the revenue report is run, then totals by day, service and doctor are shown.
- **AC-RPT-003-2** (Boundary, TC-RPT-014) — Given refunds in the range, when the report is run, then revenue is net of approved refunds.

## US-RPT-004 Stock status and expiry report

- **AC-RPT-004-1** (Positive, TC-RPT-008) — Given stock data, when the report is run, then current quantities by item and items nearing expiry are listed.

## US-RPT-005 CSV and print export (permission-gated, audited)

- **AC-RPT-005-1** (Positive, TC-RPT-009) — Given a report, when the Admin exports with a reason, then a CSV downloads and the export is audited.
- **AC-RPT-005-2** (Security, TC-RPT-010) — Given a role without export permission, when export is requested, then the response is 403.
- **AC-RPT-005-3** (Positive, TC-RPT-015) — Given a report, when print view is chosen, then a print-friendly layout is shown.

## US-SET-001 Clinic profile and operational settings

- **AC-SET-001-1** (Positive, TC-SET-001) — Given an Admin session, when settings are saved, then they take effect and the change is audited with old and new keys.
- **AC-SET-001-2** (Negative, TC-SET-002) — Given an invalid value such as slot length 0, when it is saved, then it is rejected with a field error.
- **AC-SET-001-3** (Security, TC-SET-003) — Given a non-Admin session, when settings are changed, then the response is 403.

## US-SET-002 Enable/disable modules

- **AC-SET-002-1** (Positive, TC-SET-004) — Given the Inventory module, when the Admin disables it, then its menu items are hidden, other modules work, and data is kept.
- **AC-SET-002-2** (Negative, TC-SET-005) — Given the AUT, AUD or SET module, when disabling is attempted, then it is rejected.

## US-SET-003 Encrypted local backup

- **AC-SET-003-1** (Positive, TC-SET-006) — Given an Admin session and a writable backup folder, when Backup is clicked, then an encrypted file with a manifest and SHA-256 checksum is created and listed.
- **AC-SET-003-2** (Negative, TC-SET-007) — Given a non-writable backup folder, when Backup is clicked, then a clear error is shown and no partial file remains.
- **AC-SET-003-3** (Security, TC-SET-008) — Given a backup file, when it is searched for a known synthetic patient name, then the name is not found in plaintext.

## US-SET-004 Restore from backup with verification

- **AC-SET-004-1** (Positive, TC-SET-009, TC-SET-012) — Given a valid backup, when the Admin confirms restore, then the checksum is verified, a pre-restore backup is made, data is restored, and the application reloads.
- **AC-SET-004-2** (Negative, TC-SET-010) — Given a backup altered after creation, when restore is attempted, then the checksum fails, restore is rejected and the current data is unchanged.
- **AC-SET-004-3** (Negative, TC-SET-011) — Given a wrong or missing key, when restore is attempted, then restore is rejected with a clear message.

## US-SET-005 PHI encryption at rest

- **AC-SET-005-1** (Positive, TC-SET-013) — Given PHI columns, when the database file is inspected, then PHI values are ciphertext.
- **AC-SET-005-2** (Positive, TC-SET-014) — Given the application, when it reads and writes PHI, then encryption and decryption are transparent to users.
- **AC-SET-005-3** (Negative, TC-SET-015) — Given the key file is missing, when the application starts, then it refuses to start with a clear message (fail closed).

## US-SET-006 Retention settings

- **AC-SET-006-1** (Positive, TC-SET-017) — Given an Admin session, when retention is set to a value at or above the minimum, then it is saved and audited.
- **AC-SET-006-2** (Negative, TC-SET-018) — Given a value below the documented minimum, when it is saved, then it is rejected.
- **AC-SET-006-3** (Positive, TC-SET-019) — Given retention is configured, when time passes, then no automatic purge occurs in the MVP.
