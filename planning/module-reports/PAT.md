# Module report - M2 PAT (Patients)

Developer agent. Folder `src/modules/patients`. Date 2026-11-14. Stories US-PAT-001..008.

## Story status

| Story | Status | Evidence (tests in `src/modules/patients/tests`) |
|---|---|---|
| US-PAT-001 Register | Done | patient-registration: "TC-PAT-001 creates patient with automatic MRN, audits, publishes event", "TC-PAT-005 MRNs distinct and sequential", "TC-PAT-002 missing required fields", "TC-PAT-003/004 phone/email", "TC-PAT-004 boundaries DOB today/tomorrow/121y (G-11)", "G-02 PHI columns encrypted at rest", AAD swap test, rollback-on-audit-failure test; patient-rules (DOB 120y/121y/leap day) |
| US-PAT-002 Search | Done | patient-search-masking "US-PAT-002 search" (11 tests: prefix, MRN, phone, DOB, first+last, empty, min length, SQL metacharacters, search audit without text, pagination default 25, inactive filter); search-query.test |
| US-PAT-003 Edit + history | Done | patient-edit-status "US-PAT-003" (history names only, no values, blind-index re-index, MRN read-only via strict schema, stale edit -> 409 CONFLICT, no-op writes nothing) |
| US-PAT-004 Duplicates | Done | patient-registration "US-PAT-004" (409 DUPLICATE_PATIENT with matches, phone match, no warning on different DOB, reason required, reason audited and stored encrypted, inactive patients included) |
| US-PAT-005 Allergies/conditions | Done (free text) | clinical-consent "US-PAT-005 allergies" and "chronic conditions" (encrypted at rest, duplicates, boundaries 100/200 chars, explicit "No known allergies", soft remove, other-patient id gives 404) |
| US-PAT-006 Deactivate/reactivate | Partial | Done: soft deactivate/reactivate, Admin-only, reason, events, audit, no delete route + DB trigger (G-07). Partial: the "future appointments block" (BR-PAT-05) is implemented against an injectable check (`RegisterFutureAppointmentCheck`) that defaults to "no future appointments" until APT registers its check (see Needs from others). Tested with a fake check (422 BR-PAT-05) |
| US-PAT-007 Privacy notice ack | Done | clinical-consent "US-PAT-007" (who/when/version stored and audited, banner flag `privacyNoticeAcknowledged`, revoke, notice text/version from settings keys, neutral/unconfigured by default) |
| US-PAT-008 PHI masking | Done | patient-search-masking "US-PAT-008" (billing list masked, hidden keys absent from raw body, doctor/nurse/receptionist full, admin masked, masked vs full audited); rbac-contract summary tests |

## Endpoints (all under /api/v1)
| Method + path | Permission |
|---|---|
| GET /patients?q&active&page&pageSize | patients.read |
| POST /patients/duplicate-check | patients.create |
| POST /patients | patients.create (201; 409 DUPLICATE_PATIENT; optional `confirmNotDuplicate` + `duplicateReason`, optional `privacyNoticeAck`) |
| GET /patients/:id | patients.read (masked unless patients.read_full) |
| PATCH /patients/:id | patients.update (partial, optional `reason`, optional `expectedUpdatedAt`) |
| POST /patients/:id/deactivate, /reactivate | patients.deactivate |
| GET /patients/:id/history | patients.read_full |
| GET, POST /patients/:id/allergies; PATCH /patients/:id/allergies/:allergyId | allergies.read / allergies.manage |
| GET, POST /patients/:id/conditions; PATCH /patients/:id/conditions/:cid | allergies.read / allergies.manage |
| GET, POST /patients/:id/consents; POST /patients/:id/consents/:cid/revoke | consents.manage |
| GET /patients/privacy-notice (ADDED, not in spec) | consents.manage |

No DELETE route exists. Permissions used: patients.read, patients.read_full, patients.create, patients.update, patients.deactivate, allergies.read, allergies.manage, consents.manage (all 8 in the manifest; no new permission).

## Events and audit
- Emitted after commit, payload `{ patientId }` only: PatientRegistered, PatientUpdated (only when a field really changed), PatientDeactivated, PatientReactivated. Consumed: none.
- Audit actions (written inside the business transaction via `ports.audit.Record(evt, db)`; verified `inTransaction` in tests): patient.create, patient.read (summary `view=full|masked;via=api|interface`), patient.search (shape only), patient.update (field names), patient.deactivate, patient.reactivate, patient.duplicate_check, patient.duplicate_override (reason), patient.history.read, allergy.read/create/update, condition.read/create/update, consent.read/create/revoke. RBAC denials are audited by the kernel `Authorize` (rbac.denied). Summaries contain IDs and field names only.

## Public interface (`index.ts`, contract-tested)
`CreateModule`, `manifest`, `GetPatientSummary(patientId, viewer)`, `PatientExists(patientId)`, `GetAllergies(patientId, viewer?)`, `GetPatientDisplayName(patientId, viewer)`; additive: `IsPatientActive(patientId)`, `RegisterFutureAppointmentCheck(fn)`. `viewer` = `{ userId, username?, roleId?, sourceIp?, permissions }`. Interface functions throw "not initialized" before `CreateModule` / after `Shutdown`.

## Files created
- `src/modules/patients/`: index.ts, README.md, module.manifest.json (unchanged), types/{patient-types,clinical-types}.ts, validation/{patient-rules,patient-schemas,clinical-schemas}.ts, repository/{patient,allergy,condition,consent,history}-repository.ts, service/{patient,patient-search,patient-status,patient-history,duplicate-detection,allergy,condition,consent}-service.ts + patient-masking-service, patient-presenter, patient-field-mapper, patient-services, search-query, service-deps, routes/{patient,patient-status,clinical,consent}-routes.ts + viewer.ts, events/patient-events.ts, ui/ (module-ui.tsx, patient-list-page, register-page, patient-detail-page, edit-page, patient-form, patient-form-values, overview/clinical/consents/history panels, deactivate-dialog, patient-api, paths, patients.css), tests/ (8 test files + helpers/test-kit.ts, helpers/api-helpers.ts).
- `database/seeds/steps/pat-seed.ts` (filled; registration line already existed in `steps/index.ts`).
- `planning/module-reports/PAT.md`.

## UI
Patient list + search (active filter, pagination, empty/loading/error states, 3-char hint), registration form with duplicate warning (duplicate-check before create; open existing or continue with reason), privacy-notice acknowledgment at registration, detail page with tabs Overview / Allergies & Conditions / Consents / History (tabs shown per permission), allergy banner and "Notice not acknowledged" banner, edit form (only changed fields sent, stale-edit message), deactivate/reactivate dialog (reason), confirm dialog for allergy removal. Visits/Billing links are placeholders (`/visits?patientId=`, `/billing?patientId=`). No inline styles, CSS in `ui/patients.css`, shell tokens/motion. Only verified that it compiles and bundles; it was NOT exercised in a browser (no real server started, no component tests: no DOM test library is installed).

## Commands run (real results)
- `npx vitest run src/modules/patients`: 8 files, 109 tests, all passed.
- Coverage (services only, `--coverage.include=src/modules/patients/service/**`): statements 98.16%, branches 91.54%, functions 98.98%, lines 99.12%.
- `npx eslint src/modules/patients database/seeds/steps/pat-seed.ts`: 0 errors, 12 warnings (all `max-lines-per-function`/`complexity` on long React components AllergySection, ConditionSection, ConsentsPanel, EditPage, PatientDetailPage, PatientListPage, RegisterPage, plus the test helper CreateTestKit; not refactored further).
- `npx tsc --noEmit -p .`: 0 errors in PAT files (other modules' test files currently have unrelated errors, e.g. src/modules/settings/tests).
- `npx depcruise src/modules/patients database/seeds/steps/pat-seed.ts --config .dependency-cruiser.cjs`: no violations.
- `npx prettier --check` on my files: clean. `npx vite build --outDir <scratch>`: built OK (PAT chunk ~29 kB / 8 kB gzip).
- `npx vitest run src/app/tests/application.test.ts`: 2 failures, see Defects (1 is caused by this module replacing the stub).

## Deviations from specs (with reasons)
1. Phone is REQUIRED on create (AC-PAT-001-1 / BR-PAT-02) although api-specification marks `phone?`.
2. Duplicate rule = BR-PAT-04 (same last name + DOB; first name not required) PLUS same phone (brief). Phone matching can flag family members sharing a number; it is advisory and overridable with a reason.
3. `patient_change_history.old_value_enc/new_value_enc` stay NULL (brief: names, not values). The plain-named `reason` and `patients.deactivation_reason` columns hold ENCRYPTED text (AAD `patient_change_history.reason.<id>`, `patients.deactivation_reason.<id>`) because staff free text may contain PHI; the schema names them as plain columns.
4. `GET /patients/:id/history` returns `changedBy` as a user id only: PAT may not read the users table (no foreign table access).
5. "No known allergies" has no schema column: stored as an allergy row with reserved text `NO_KNOWN_ALLERGIES` (rejected as user input); shown as `isNoKnownAllergies`, meta `allergyStatus` = recorded | none_known | unknown.
6. Search: last-name prefix index is the first 3 characters (schema), so a longer prefix is narrowed after decryption of the (small) bucket; first-name search is exact only; single token < 3 chars returns 400 with a hint (TC-PAT-008). Sorting for search results is by name; unfiltered list is sorted by MRN.
7. Added `GET /patients/privacy-notice`, optional `expectedUpdatedAt` (AC-PAT-003-3 optimistic concurrency), `privacyNoticeAck` on create, `active` filter on list (`true` default, `false`, `all`), `IsPatientActive` and `RegisterFutureAppointmentCheck` interface functions.
8. TC-PAT-024 (registration cannot finish without ack status) is NOT enforced: BR-PAT-06 says a missing acknowledgment must not block care; the record shows a banner instead. TC-PAT-026 "reveal" endpoint is not implemented (full view is permission based, every read audited with view=full|masked).
9. Admin gets masked demographics only (patients.read), consistent with the matrix; Admin cannot read allergies/history (403).

## Defects found
- (Low, kernel test) `src/app/tests/application.test.ts` line 78-81 asserts the Sprint-0 stub `GET /patients/_status` returns `implemented:false`; the real module no longer has that route, so that assertion now fails (404). Not edited (outside my folder). The same test file also fails on the AUT login placeholder (another module).
- (Low, schema) `patient_change_history.reason` and `patients.deactivation_reason` are plain TEXT columns for free text (PHI risk); mitigated by encrypting the value, but the schema should rename them `*_enc`.
- (Info) `LoadConfig`-based tests in kernel helper tolerate ModuleContext fakes; no kernel defect found.

## Needs from others
- APT: call `RegisterFutureAppointmentCheck(patientId => boolean)` (exported by `modules/patients/index.ts`) from the composition root or at APT start so BR-PAT-05 is active; use `IsPatientActive(patientId)` to refuse bookings of deactivated patients (TC-PAT-021); subscribe to `PatientDeactivated`.
- AUT: a public way to resolve user display names (or accept ids in the UI) for history/consent "who" columns; today the UI shows user ids.
- AUT seed must run before `pat-seed` (needs at least one user; prefers role_id `receptionist`); the step logs a warning and skips otherwise.
- SET: register/seed settings keys `patients.privacyNotice.version` and `patients.privacyNotice.text` (strings, empty by default; the clinic supplies the text, G-12).
- Kernel/QA: update `src/app/tests/application.test.ts` stub assertion for PAT; RPT may register report queries (e.g. registrations by day) later - none registered by PAT.
- Compliance: the legal text of the privacy notice and the approved role-to-field masking matrix (CQ-022) remain human decisions; implemented masking follows security-design 4.3 as drafted.

## Open questions
- CQ-022: confirm whether first/last name should stay visible in masked views (currently visible so staff can identify patients; only DOB/address/emergency contact/notes/blood group are removed, phone/email masked).
- Should phone-only matches count as duplicates (household/shared numbers)?
- Should edits of a deactivated patient be allowed (currently allowed, no rule found in BR-PAT-05)?
