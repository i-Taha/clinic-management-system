# Module report - M4 VIS (Clinical Visits)

Developer agent, 2026-11-14. Folder `src/modules/visits`. All commands below were actually run; results are real.

## Story status
| Story | Status | Evidence (tests in `src/modules/visits/tests/`) |
|-------|--------|-----------------------------------------------|
| US-VIS-001 start visit + vitals | Done (backend + UI) | visit-flow.test.ts: start from checked-in appointment as nurse (patient/doctor from appointment, `VisitStarted`), non-checked-in rejected 409, unknown 404, second visit for same appointment 409, walk-in, unknown/inactive patient, non-doctor, duplicate open visit, body validation, audit rollback, APT down => 503 while walk-ins work. vitals.test.ts: min/max accepted and one unit beyond rejected with allowed range (temp, HR, SpO2, SBP, RR), data.json boundaries (30.0/43.0 C), non-numeric/fractional, empty body, unknown field, settings override + clamp, inconsistent range falls back, settings port failure, completed visit 409, nurse denied notes |
| US-VIS-002 ICD-10 diagnosis | Done (with SAMPLE list, CQ-021 open) | diagnosis.test.ts: search by code/text/LIKE-escaping, add with encrypted comment, unknown/free-text/injection/inactive codes 400 with documented message, duplicate 409, exactly one primary (demotes), SetPrimary, remove while open (not after completion), cross-visit id 404, nurse cannot search/write but can read; icd10-importer.test.ts (CSV import path) |
| US-VIS-003 notes draft/save | Done | notes.test.ts: create/re-save draft audited each time, body encrypted (raw value not plaintext, wrong AAD fails), 10000/10001 boundary, blank rejected, nurse/receptionist/billing/pharmacist 403, only author edits drafts; UI auto-saves 2 s after last edit |
| US-VIS-004 sign and lock | Done | notes.test.ts: sign stores HMAC-SHA256 of body + signer + time, `NoteSigned`, audit; missing chief complaint 400 naming the field; other doctor 403, nurse 403; update/second sign on signed note 409 `NOTE_LOCKED`; DB trigger refuses UPDATE/DELETE of signed note and any DELETE; tampering outside the service is detected (`integrityOk=false`); signing after visit completion works |
| US-VIS-005 addendum | Done | notes.test.ts: dated addendum with author, original unchanged (MAC still valid), encrypted, empty body/reason 400, unsigned note 409 with message "Addenda can only be added to signed notes.", nurse 403, DB triggers block addendum update/delete |
| US-VIS-006 history | Done (backend + UI) | visit-flow.test.ts: newest first, primary diagnosis + count, audited as `visit.history.read` against the patient, unknown patient 404; rbac-audit.test.ts: receptionist/billing/pharmacist 403 |

AC deviation: AC-VIS-004-1 says signing makes the visit "Signed" and the appointment Completed. The schema only has `open`/`completed` visit status, and a doctor may sign one note and continue (prescriptions), so signing emits `NoteSigned` only; the appointment completes through the explicit `POST /visits/:id/complete` (`VisitCompleted`, which APT consumes). Needs product confirmation.

## Endpoints (all under /api/v1)
| Method | Path | Permission |
|--------|------|-----------|
| POST | /visits | visits.start (201) |
| GET | /visits (additive: `?status,patientId,page,pageSize`) | visits.read |
| GET | /visits/:id | visits.read |
| PATCH | /visits/:id | visits.write |
| POST | /visits/:id/complete | visits.write |
| GET | /patients/:id/visits | visits.read |
| POST | /visits/:id/vitals | vitals.write (201) |
| GET | /icd10?q= | diagnoses.write |
| GET | /visits/:id/diagnoses | visits.read |
| POST | /visits/:id/diagnoses | diagnoses.write (201) |
| POST | /visits/:id/diagnoses/:did/primary (additive) | diagnoses.write |
| DELETE | /visits/:id/diagnoses/:did | diagnoses.write |
| POST | /visits/:id/notes | notes.write (201) |
| PATCH | /notes/:id | notes.write (409 NOTE_LOCKED if signed) |
| POST | /notes/:id/sign | notes.sign |
| GET / POST | /notes/:id/addenda | visits.read / notes.addendum |

`GET /visits/:id` returns `{ visit, patient{displayName, allergies, unavailable}, vitals[], vitalsLimits, vitalsLimitsProvisional: true, diagnoses[], notes[] }`. Errors used: 400 VALIDATION_FAILED (fieldErrors), 404, 403, 409 INVALID_STATE / CONFLICT / NOTE_LOCKED, 422 BUSINESS_RULE_VIOLATION (`rule: VIS-COMPLETE-REQUIRES-DIAGNOSIS`), 503 MODULE_DEGRADED (APT lookup failed on an appointment start).

## Permissions used
visits.read, visits.start, visits.write, vitals.write, diagnoses.write, notes.write, notes.sign, notes.addendum (all 8 in the manifest; test asserts routes and manifest match). Admin has none.

## Events
Emitted after commit, IDs only: `VisitStarted`, `VisitCompleted`, `NoteSigned`. Consumed: none. APT already consumes the first two (its `visit-handlers.ts`).
Audit actions (all inside the business transaction, summaries hold IDs and field names only): visit.started, visit.updated, visit.completed, visit.read, vitals.read, note.read, visit.list, visit.history.read, vitals.recorded, diagnosis.added / .primary_set / .removed / .read, note.draft_saved, note.signed, note.addendum_added, note.addenda.read. RBAC denials (`rbac.denied`) come from the kernel Authorize.

## Files created
- Module: `index.ts`, `module-factory.ts`, `module.manifest.json` (unchanged), `README.md`, `data/icd10-sample.ts`, `integration/external-adapters.ts`, `types/{visit-types,external-ports}.ts`, `validation/visit-schemas.ts`, `repository/{visit,vitals,diagnosis,icd10,note,addendum}-repository.ts`, `service/{vis-deps,vitals-limits,note-mac,visit-mapper,visit-service,vitals-service,diagnosis-service,note-service,icd10-importer,build-services}.ts`, `routes/{route-support,visit-routes,clinical-routes,note-routes}.ts`, `ui/{module-ui,visits-page,start-visit-form,visit-workspace,patient-banner,vitals-tab,vitals-fields,exam-tab,diagnosis-tab,notes-tab,note-card,addenda-panel,visit-tabs,vis-api,use-load,form-errors}.ts(x)`, `ui/visits.css`, `tests/*` (8 test files + `test-harness.ts`, `api-helpers.ts`).
- Outside the module: `database/seeds/steps/vis-seed.ts` (filled; already registered, order 50), this report.

## Commands run and results
- `npx vitest run src/modules/visits` -> 8 files, **108 tests passed** (one earlier run showed 1 file failing while APT/PAT files were being edited concurrently by other agents; the immediate rerun and all later runs were green; not reproduced).
- Coverage on `service/**`, `repository/**`, `routes/**`: **98.29% statements / 93.18% branches / 98.63% functions / 98.81% lines** (target >= 80%).
- `npx eslint src/modules/visits database/seeds/steps/vis-seed.ts` -> **0 errors, 7 warnings** (React page components in `ui/` over the 60-line / complexity-10 limits: DiagnosisTab, ExamTab, NoteCard, VisitsPage; plus the 108-line test harness factory). Not refactored further.
- `npx tsc --noEmit -p .` -> no errors in VIS files (typed against the REAL PAT, APT and AUT `index.ts`).
- `npx depcruise src/modules/visits database/seeds/steps/vis-seed.ts --config .dependency-cruiser.cjs` -> no dependency violations (173 modules).
- `npx vite build` to a scratch folder -> UI compiles.
- Seed: `visits-seed.test.ts` runs the real migrations: 15 ICD rows, 6 completed visits with vitals, primary diagnosis and signed notes (MAC verified), idempotent on rerun; skips with a warning when no doctors/patients; notes stay drafts with a warning when the note-MAC key cannot be loaded.
- Not run: real server / browser / Playwright / axe (UI only compile-checked); whole-project suite.

## Defects found
- None in the kernel. Observation (low): the visit DELETE endpoint for diagnoses is a hard delete (API spec allows it while the visit is open); audited, but G-07 spirit would prefer soft delete. Left as specified.

## Deviations from specs (with reasons)
1. Signing does not change visit/appointment status (see above).
2. Additive endpoints: `GET /visits` (open-visit worklist for the page; PHI-free audit `visit.list`) and `POST /visits/:id/diagnoses/:did/primary` (component-design lists `SetPrimary`).
3. Vitals defaults: temperature 30.0 to 43.0 C (not the 25.0 to 45.0 DB CHECK) to match `data.json` boundaries; everything else equals the DB CHECK bounds. All labelled placeholders (CQ-020).
4. Completing a visit requires a diagnosis (API spec "rule pending BA"): setting `visits.requireDiagnosisToComplete`, default true; rule id `VIS-COMPLETE-REQUIRES-DIAGNOSIS` (no official BR number exists).
5. `content_mac` is the HMAC over the plaintext body only (as the schema comment says), not over the note id; verified on every read.
6. Walk-in start requires `doctorId` (staff profile id from AUT `/doctors`); there is no "current user is the doctor" shortcut because AUT exposes no user-id to staff-id lookup.
7. Visit content edits (PATCH/complete/diagnoses) are allowed to any doctor, not only the visit's doctor (no spec rule); notes are author-only (BR-VIS-06).
8. Break-glass: AUT's `HasActiveGrant` is NOT consulted (CQ-018 open: nothing is defined for what it overrides; VIS has no patient-scoped denial to override).
9. Nurses (`visits.read`) see note bodies in the visit detail (the API spec returns notes in `GET /visits/:id`; there is no `notes.read` permission). Confirm minimum-necessary intent.

## Needs from others
- **PAT**: UI link from the patient record already points to `/visits?patientId=<id>` (handled). `IsPatientActive` (additive PAT export) is used.
- **APT**: queue UI can link to `/visits?appointmentId=<id>` to pre-fill the start form. APT must keep consuming `VisitStarted`/`VisitCompleted` (done).
- **RX**: honour `?visitId=` on `/prescriptions` and `/prescriptions/labs` (VIS tabs link there, shown for `rx.read` / `lab.read`); call `IsVisitOpen(visitId)` before accepting prescriptions/lab orders.
- **BIL**: `GetVisitSummaryForBilling` (IDs and counts only) and the `VisitCompleted` event.
- **SET**: optional settings `visits.vitals.<name>.min|max` (integers) and `visits.requireDiagnosisToComplete` (boolean); VIS falls back to defaults when absent or when SET fails.
- **Kernel seeds**: `SeedContext` has no derived keys; the VIS seed loads the note-MAC key itself via `LoadKeys(config.keysDir, {createIfMissing:false})`. Exposing `keys` on `SeedContext` would be cleaner.
- **Specs owner**: AC-VIS-004-1 wording (visit "Signed"), API spec rows for the two additive endpoints, source/approval of ICD-10 list and vitals limits.
- **QA**: Playwright/axe flows for the workspace, signing dialog and history are not written.

## Open questions
- CQ-020: approved vitals plausibility limits (until then configurable placeholders, UI labelled).
- CQ-021: official ICD-10 list and subset; the 8 real codes in the sample must be verified by a human; there is no Admin UI for the CSV import yet (function + docs only).
- Should signing auto-complete the visit (AC-VIS-004-1)? Should nurses see note text?
