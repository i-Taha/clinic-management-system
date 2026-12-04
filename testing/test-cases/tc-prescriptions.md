# Test Cases - Prescriptions & Lab Orders (M5)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-RX-001 - Create prescription

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RX-001 | US-RX-001 / FR-RX-001 | Doctor creates a prescription | Pos | P1 | drugs[0] ; prescriptions.valid | Add line with dose, frequency, duration; save | Prescription saved linked to visit | UI+API | Passed (E2E 2026-12-04) |
| TC-RX-002 | US-RX-001 / FR-RX-001 | Missing dose or frequency rejected | Neg | P1 | prescriptions.invalid | Submit incomplete line | messages.validation.required | UI | Passed (E2E 2026-12-04) |
| TC-RX-003 | US-RX-001 / FR-RX-001 | Duration 0 rejected, 1 and max accepted, max+1 rejected | Bnd | P2 | boundaries.rxDurationDays | Submit each | As described | API | Passed (E2E 2026-12-04) |
| TC-RX-004 | US-RX-001 / FR-RX-001 | Non-doctor cannot prescribe | Neg | P1 | users.nurse | Call endpoint | 403 | API | Passed (E2E 2026-12-04) |
| TC-RX-016 | US-RX-001 / FR-RX-001 | Controlled-flagged drug is blocked with a not-supported message | Neg | P1 | controlled-flagged drug | Add a line with the controlled drug | Blocked with a message that controlled-substance prescribing is not supported. Note: AC gives no message key | UI+API | Passed (unit 2026-12-04) |

### US-RX-002 - Allergy and duplicate-therapy warning (advisory)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RX-005 | US-RX-002 / FR-RX-002 | Allergy warning when drug class matches patient allergy | Pos | P1 | patients.allergic ; drugs[0] ; allergies[0] | Add drug matching allergy | Advisory warning shown (G-09) | UI | Passed (E2E 2026-12-04) |
| TC-RX-006 | US-RX-002 / FR-RX-002 | Override requires a reason and is recorded | Pos | P1 | prescriptions.overrideReason | Continue despite warning | Reason stored and audited | UI+API | Passed (E2E 2026-12-04) |
| TC-RX-007 | US-RX-002 / FR-RX-002 | Duplicate therapy warning | Pos | P2 | drugs[0] twice | Add same drug twice | Warning shown | UI | Passed (unit 2026-12-04) |
| TC-RX-008 | US-RX-002 / FR-RX-002 | No warning when no conflict | Neg | P2 | drugs[1] | Add unrelated drug | No warning | UI | Passed (unit 2026-12-04) |

### US-RX-003 - Print prescription

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RX-009 | US-RX-003 / FR-RX-003 | Print view shows patient, drugs and doctor | Pos | P2 | prescriptions.valid | Open print preview | All fields present; clinic profile shown | UI | Passed (E2E 2026-12-04) |
| TC-RX-010 | US-RX-003 / FR-RX-003 | Print view carries printable-only notice (no e-prescribing) | Pos | P2 | - | Open print preview | Notice from messages.rx.printOnly visible | UI | Passed (E2E 2026-12-04) |
| TC-RX-017 | US-RX-003 / FR-RX-003 | Billing Clerk print request returns 403 | Sec | P2 | users.billingClerk ; prescriptions.valid | Request the prescription print as Billing Clerk | 403 | API | Passed (E2E 2026-12-04) |

### US-RX-004 - Create lab order

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RX-011 | US-RX-004 / FR-RX-004 | Doctor creates a lab order | Pos | P2 | labTests[0] | Add lab order to visit | Order saved status Ordered | UI+API | Passed (E2E 2026-12-04) |
| TC-RX-012 | US-RX-004 / FR-RX-004 | Order without test name rejected | Neg | P2 | - | Submit empty | messages.validation.required | API | Passed (unit 2026-12-04) |

### US-RX-005 - Enter lab result

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RX-013 | US-RX-005 / FR-RX-005 | Nurse enters a result with abnormal flag | Pos | P2 | labTests[0] ; labResults.abnormal | Enter value outside reference range | Result saved with abnormal flag | UI | Passed (E2E 2026-12-04) |
| TC-RX-014 | US-RX-005 / FR-RX-005 | Result for a non-existing order rejected | Neg | P2 | - | POST result with random id | 404 | API | Passed (unit 2026-12-04) |
| TC-RX-015 | US-RX-005 / FR-RX-005 | Numeric result range validation | Bnd | P2 | boundaries.labValue | Submit extremes | Out-of-range rejected | API | Passed (unit 2026-12-04) |
| TC-RX-018 | US-RX-005 / FR-RX-005 | Corrected lab result keeps the previous value in history | Pos | P2 | labResults.abnormal ; labResults.normal | Enter a result; correct it; open the result history | New value is current; previous value is kept in history. Note: AC does not say who may correct | UI+API | Passed (E2E 2026-12-04) |
