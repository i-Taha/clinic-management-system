# Test Cases - Clinical Visits (M4)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-VIS-001 - Start visit and record vitals

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-VIS-001 | US-VIS-001 / FR-VIS-001 | Start visit from checked-in appointment and record vitals | Pos | P1 | appointments.valid[0] ; visits.vitals.valid | Nurse starts visit; enter vitals | Visit created In-consultation; vitals saved | UI+API | Passed (E2E 2026-12-04) |
| TC-VIS-002 | US-VIS-001 / FR-VIS-001 | Vitals range boundaries (temp, pulse, BP, SpO2) | Bnd | P1 | visits.vitals.boundary[*] | Submit min, max and just outside | Inside accepted; outside rejected messages.vitals.outOfRange (G-11) | API+Unit | Passed (E2E 2026-12-04) |
| TC-VIS-003 | US-VIS-001 / FR-VIS-001 | Non-numeric vitals rejected | Neg | P1 | visits.vitals.invalid | Submit letters | messages.validation.number | UI | Passed (E2E 2026-12-04) |
| TC-VIS-004 | US-VIS-001 / FR-VIS-001 | Cannot start visit for a not-checked-in appointment | Neg | P2 | appointments.valid[1] | Try start | Rejected (BA to confirm rule BR-VIS) | API | Passed (unit 2026-12-04) |

### US-VIS-002 - Diagnosis using local ICD-10 subset

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-VIS-005 | US-VIS-002 / FR-VIS-002 | Doctor selects diagnosis from ICD-10 subset | Pos | P1 | icd10[0] | Search code; select; set primary | Diagnosis saved with code and description | UI | Passed (E2E 2026-12-04) |
| TC-VIS-006 | US-VIS-002 / FR-VIS-002 | Free-text or unknown code rejected | Neg | P1 | icd10Invalid | Submit unknown code | messages.diagnosis.unknownCode | API | Passed (unit 2026-12-04) |
| TC-VIS-007 | US-VIS-002 / FR-VIS-002 | Multiple diagnoses with exactly one primary | Pos | P2 | icd10[0..1] | Add two; mark primary | Only one primary allowed | API | Passed (unit 2026-12-04) |

### US-VIS-003 - Clinical notes

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-VIS-008 | US-VIS-003 / FR-VIS-003 | Doctor saves draft clinical notes | Pos | P1 | visits.notes.valid | Write notes; save | Draft stored; shows Draft status | UI | Passed (E2E 2026-12-04) |
| TC-VIS-009 | US-VIS-003 / FR-VIS-003 | Pharmacist cannot read or write notes | Neg | P1 | users.pharmacist | Call notes endpoints | 403 | API | Passed (unit 2026-12-04) |
| TC-VIS-010 | US-VIS-003 / FR-VIS-003 | Maximum note length enforced | Bnd | P2 | boundaries.noteLength | Submit max and max+1 | max+1 rejected | API | Passed (unit 2026-12-04) |
| TC-VIS-019 | US-VIS-003 / FR-VIS-003 | Nurse cannot write clinical notes (403) while vitals entry works | Sec | P1 | users.nurse ; visits.vitals.valid ; visits.notes.valid | As Nurse call the note-save endpoint; then save vitals | Note save returns 403; vitals saved | API | Passed (E2E 2026-12-04) |
| TC-VIS-020 | US-VIS-003 / FR-VIS-003 | Signing with an empty chief complaint reports the missing field | Neg | P1 | visits.notes.valid with chief complaint empty ; visitFlow.incompleteNoteMessage | Save a draft without chief complaint; Doctor attempts to sign | Sign action reports the missing chief complaint; note not signed | UI+API | Passed (E2E 2026-12-04) |

### US-VIS-004 - Sign and lock note

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-VIS-011 | US-VIS-004 / FR-VIS-004 | Doctor signs and locks a note | Pos | P1 | visits.notes.valid | Sign note | Status Signed with time and author; fields read-only | UI+API | Passed (E2E 2026-12-04) |
| TC-VIS-012 | US-VIS-004 / FR-VIS-004 | Edit after sign blocked in UI and API (G-08) | Neg | P1 | visits.notes.valid | Try edit via UI and PUT | Blocked; 409 or 403; text unchanged | UI+API | Passed (E2E 2026-12-04) |
| TC-VIS-013 | US-VIS-004 / FR-VIS-004 | Nurse cannot sign | Neg | P1 | users.nurse | Call sign endpoint | 403 | API | Passed (E2E 2026-12-04) |
| TC-VIS-021 | US-VIS-004 / FR-VIS-004 | A different Doctor cannot sign the note | Neg | P1 | users.doctor ; second doctor account (users.doctor2) | Doctor A drafts a note; Doctor B tries to sign | Rejected; the note stays unsigned | API | Passed (unit 2026-12-04) |

### US-VIS-005 - Addendum to signed note

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-VIS-014 | US-VIS-005 / FR-VIS-005 | Addendum appended with author and time | Pos | P1 | visits.notes.addendum | Add addendum to signed note | Addendum listed after original; original unchanged | UI+API | Passed (E2E 2026-12-04) |
| TC-VIS-015 | US-VIS-005 / FR-VIS-005 | Addendum on unsigned note rejected | Neg | P1 | - | Add addendum to draft | messages.notes.notSigned | API | Passed (E2E 2026-12-04) |
| TC-VIS-016 | US-VIS-005 / FR-VIS-005 | Addendum cannot be edited or deleted | Neg | P2 | - | Attempt change | Blocked | API | Passed (unit 2026-12-04) |
| TC-VIS-022 | US-VIS-005 / FR-VIS-005 | Empty addendum rejected | Neg | P2 | visits.notes.addendum with empty text | Add an empty addendum to a signed note | Rejected; no addendum stored | UI+API | Passed (unit 2026-12-04) |

### US-VIS-006 - Patient visit history view

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-VIS-017 | US-VIS-006 / FR-VIS-006 | Doctor sees chronological visit history | Pos | P2 | patients.valid[0] | Open history | Visits newest first; access audited | UI | Passed (unit 2026-12-04) |
| TC-VIS-018 | US-VIS-006 / FR-VIS-006 | Receptionist denied clinical history | Neg | P1 | users.receptionist | Call history endpoint | 403 | API | Passed (E2E 2026-12-04) |
| TC-VIS-023 | US-VIS-006 / FR-VIS-006 | Billing Clerk requesting visit history gets 403 | Sec | P2 | users.billingClerk | Call the visit-history endpoint | 403 | API | Passed (unit 2026-12-04) |
