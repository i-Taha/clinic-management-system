# Test Cases - Patients (M2)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-PAT-001 - Register patient

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PAT-001 | US-PAT-001 / FR-PAT-001 | Register a valid patient | Pos | P1 | patients.valid[0] | Receptionist opens New Patient; fill; save | Patient saved; MRN generated; success message; audit CREATE | UI+API | Passed (E2E 2026-12-04) |
| TC-PAT-002 | US-PAT-001 / FR-PAT-001 | Missing required fields rejected | Neg | P1 | patients.invalid[label=missingRequired] | Submit incomplete form | Inline messages.validation.required per field; nothing saved | UI+API | Passed (E2E 2026-12-04) |
| TC-PAT-003 | US-PAT-001 / FR-PAT-001 | Invalid phone and email formats rejected | Neg | P1 | patients.invalid[label=badPhone,badEmail] | Submit each | messages.validation.phone / email | API | Passed (E2E 2026-12-04) |
| TC-PAT-004 | US-PAT-001 / FR-PAT-001 | Birth date boundaries: today OK, tomorrow rejected, over 120 years rejected | Bnd | P1 | boundaries.dob | Submit each date | Only plausible dates accepted (G-11) | API+Unit | Passed (E2E 2026-12-04) |
| TC-PAT-005 | US-PAT-001 / FR-PAT-001 | MRN is unique and sequential-safe | Pos | P1 | patients.valid[0..2] | Create 3 patients | Distinct MRNs | API | Passed (unit 2026-12-04) |

### US-PAT-002 - Search patients

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PAT-006 | US-PAT-002 / FR-PAT-002 | Search by name, MRN, phone and DOB | Pos | P1 | patients.valid[0] | Search each key | Patient found; results masked per role | UI | Passed (E2E 2026-12-04) |
| TC-PAT-007 | US-PAT-002 / FR-PAT-002 | No match shows empty state | Neg | P1 | patients.search.noMatch | Search unknown value | Empty-state message | UI | Passed (E2E 2026-12-04) |
| TC-PAT-008 | US-PAT-002 / FR-PAT-002 | Minimum query length enforced | Bnd | P2 | boundaries.searchMinChars | Search with min-1 and min characters | min-1 gives hint; min returns results | UI | Passed (E2E 2026-12-04) |
| TC-PAT-009 | US-PAT-002 / FR-PAT-002 | SQL metacharacters are treated as literal text | Sec | P1 | securityPayloads.sqli[*] | Search with payloads | No error leak, no extra rows, empty result | API | Passed (unit 2026-12-04) |
| TC-PAT-028 | US-PAT-002 / FR-PAT-002 | Search records a SEARCH audit event without the search values | Pos | P2 | users.receptionist ; patients.valid[0] | Run a search; read the audit log | SEARCH event recorded; the search term values are not stored | API | Passed (unit 2026-12-04) |

### US-PAT-003 - Edit patient with change history

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PAT-010 | US-PAT-003 / FR-PAT-003 | Edit patient and see history entry | Pos | P1 | patients.valid[0] ; patients.edit | Change address; open history | History shows who/when/field; audit UPDATE | UI+API | Passed (E2E 2026-12-04) |
| TC-PAT-011 | US-PAT-003 / FR-PAT-003 | Invalid edit rejected, record unchanged | Neg | P1 | patients.invalid[label=badPhone] | Edit with bad phone | Error shown; data unchanged | UI+API | Passed (unit 2026-12-04) |
| TC-PAT-012 | US-PAT-003 / FR-PAT-003 | Pharmacist cannot edit patients | Neg | P1 | users.pharmacist | Call edit endpoint | 403 | API | Passed (unit 2026-12-04) |
| TC-PAT-029 | US-PAT-003 / FR-PAT-003 | MRN stays read-only on edit | Neg | P2 | patients.valid[0] | Open edit; try to change the MRN in the UI and through the API | MRN field is read-only and the MRN is unchanged. Note: AC does not say whether the API rejects or ignores the change | UI+API | Passed (unit 2026-12-04) |
| TC-PAT-030 | US-PAT-003 / FR-PAT-003 | Stale edit shows a conflict and overwrites nothing | Neg | P2 | patients.valid[0] ; patients.edit ; two sessions | Users A and B open the same patient; A saves; B saves stale data | Conflict message shown to B; A's saved data is not overwritten | UI+API | Passed (unit 2026-12-04) |

### US-PAT-004 - Duplicate patient detection

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PAT-013 | US-PAT-004 / FR-PAT-004 | Possible duplicate warns on same name + DOB | Pos | P1 | patients.duplicate | Register patient identical on name and DOB | Warning lists existing patient; user may open it or continue with reason | UI | Passed (E2E 2026-12-04) |
| TC-PAT-014 | US-PAT-004 / FR-PAT-004 | Different DOB gives no warning | Neg | P2 | patients.valid[1] | Register same name, different DOB | No warning | API | Passed (unit 2026-12-04) |
| TC-PAT-015 | US-PAT-004 / FR-PAT-004 | Continue-anyway requires and records a reason | Pos | P2 | patients.duplicate | Choose continue; leave reason empty then fill | Empty rejected; reason stored and audited | UI+API | Passed (E2E 2026-12-04) |
| TC-PAT-031 | US-PAT-004 / FR-PAT-004 | No matching patient gives no duplicate warning | Neg | P2 | patients.valid[1] | Register a patient whose last name and date of birth match no existing patient | Saved without a warning. Note: AC-PAT-004-3 (same last name, different DOB) is covered by TC-PAT-014 | UI | Passed (unit 2026-12-04) |

### US-PAT-005 - Allergies and chronic conditions

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PAT-016 | US-PAT-005 / FR-PAT-005 | Add allergy and chronic condition | Pos | P1 | patients.valid[0] ; allergies[0] | Open patient; add allergy | Shown on chart header; audit CREATE | UI | Passed (E2E 2026-12-04) |
| TC-PAT-017 | US-PAT-005 / FR-PAT-005 | Duplicate allergy rejected | Neg | P2 | allergies[0] | Add same allergy twice | messages.allergy.duplicate | API | Passed (E2E 2026-12-04) |
| TC-PAT-018 | US-PAT-005 / FR-PAT-005 | Maximum text length enforced | Bnd | P2 | boundaries.allergyNote | Submit max and max+1 characters | max+1 rejected | API | Passed (unit 2026-12-04) |
| TC-PAT-019 | US-PAT-005 / FR-PAT-005 | Removing an allergy is a soft change and audited | Pos | P2 | allergies[0] | Remove allergy | Marked inactive with who/when; history kept | API | Passed (E2E 2026-12-04) |
| TC-PAT-032 | US-PAT-005 / FR-PAT-005 | Explicit No known allergies is shown on the banner | Pos | P2 | patients.valid[1] (no allergies) | Open the patient; mark No known allergies | Banner shows that status | UI | Passed (unit 2026-12-04) |
| TC-PAT-033 | US-PAT-005 / FR-PAT-005 | Allergy with empty substance rejected | Neg | P2 | allergies[0] with the substance emptied | Submit an allergy with an empty substance | Rejected with a field error; nothing saved | UI+API | Passed (E2E 2026-12-04) |

### US-PAT-006 - Deactivate/reactivate patient (soft)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PAT-020 | US-PAT-006 / FR-PAT-006 | Admin deactivates and reactivates a patient | Pos | P2 | patients.valid[2] | Deactivate; verify; reactivate | Status changes; audited | UI | Passed (E2E 2026-12-04) |
| TC-PAT-021 | US-PAT-006 / FR-PAT-006 | Deactivated patient cannot be booked | Neg | P2 | patients.valid[2] | Try to book appointment | messages.patient.inactive | API | Passed (unit 2026-12-04) |
| TC-PAT-022 | US-PAT-006 / FR-PAT-006 | No hard-delete endpoint exists (G-07) | Neg | P1 | - | DELETE /api/v1/patients/{id} | 404 or 405; record intact | API | Passed (unit 2026-12-04) |
| TC-PAT-034 | US-PAT-006 / FR-PAT-006 | Deactivation blocked while future appointments exist | Neg | P2 | patients.valid[0] ; appointments.valid[0] | Admin deactivates a patient with a future appointment; cancel the appointments; retry | Blocked until the appointments are cancelled, then allowed | UI+API | Passed (unit 2026-12-04) |
| TC-PAT-035 | US-PAT-006 / FR-PAT-006 | Non-Admin deactivation returns 403 | Sec | P2 | users.receptionist ; patients.valid[0] | Call the deactivate endpoint as a non-Admin | 403 | API | Passed (unit 2026-12-04) |

### US-PAT-007 - Privacy notice acknowledgment record

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PAT-023 | US-PAT-007 / FR-PAT-007 | Privacy notice acknowledgment stored with date and user | Pos | P1 | patients.valid[0] | Tick acknowledgment at registration | Acknowledgment record visible on chart | UI | Passed (unit 2026-12-04) |
| TC-PAT-024 | US-PAT-007 / FR-PAT-007 | Privacy-notice acknowledgment is recorded with who, when and notice version, and audited (BR-PAT-06; supersedes the earlier "registration blocked without status" wording) | Pos | P1 | patients.valid[0] | Record an acknowledgment for a patient | Acknowledgment stored with recorder, time, document version and method; audited; the record shows acknowledged. A missing acknowledgment does NOT block registration (BR-PAT-06): see TC-PAT-036 and TC-PAT-025 | API | Passed (unit 2026-12-04) |
| TC-PAT-036 | US-PAT-007 / FR-PAT-007 | Missing acknowledgment shows a banner but does not block work | Pos | P2 | patients.valid[1] without an acknowledgment | Open the record of a patient without acknowledgment; edit or book | Banner Notice not acknowledged shown; work not blocked. Note: consistent with BR-PAT-06; TC-PAT-024 was reworded (R2-02) so the two no longer contradict each other | UI | Passed (E2E 2026-12-04) |

### US-PAT-008 - PHI masking by role

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PAT-025 | US-PAT-008 / FR-PAT-008 | Lists mask sensitive fields for roles without need | Pos | P1 | users.billingClerk ; patients.valid[0] | Open patient list | Phone/address partially masked per spec | UI | Passed (E2E 2026-12-04) |
| TC-PAT-026 | US-PAT-008 / FR-PAT-008 | Reveal for permitted role is audited | Pos | P1 | users.nurse | Click reveal | Value shown; REVEAL event recorded | UI+API | Manual / not automatable (The product has no reveal action: roles without full access get a masked view with no 'Reveal' control and no REVEAL audit event (no 'reveal' in...) |
| TC-PAT-027 | US-PAT-008 / FR-PAT-008 | Billing clerk cannot see clinical data | Neg | P1 | users.billingClerk | Open clinical endpoints | 403 | API | Passed (E2E 2026-12-04) |
| TC-PAT-037 | US-PAT-008 / FR-PAT-008 | Doctor sees full clinical and demographic data | Pos | P1 | users.doctor ; patients.valid[0] | Open the patient as Doctor | Full clinical and demographic data shown, nothing masked | UI+API | Passed (unit 2026-12-04) |
| TC-PAT-038 | US-PAT-008 / FR-PAT-008 | Masked value is absent from the API response | Sec | P1 | users.billingClerk ; patients.valid[0] | Request the patient list as Billing Clerk; inspect the raw response body | Hidden value is absent from the response, not merely hidden by CSS | API | Passed (unit 2026-12-04) |
