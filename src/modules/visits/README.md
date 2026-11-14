# VIS - Clinical Visits (M4, `src/modules/visits`)

Start a visit (from a checked-in appointment or as a walk-in), vitals with range validation, diagnoses from a local ICD-10 subset, clinical notes (draft, sign and lock, addenda), patient visit history. Stories US-VIS-001..006.

## Public interface (`index.ts`; other modules import nothing else)
| Function | Purpose |
|----------|---------|
| `GetVisit(id, viewer)` | visit + vitals + diagnoses + notes + patient banner (decrypted, audited); `null` when unknown |
| `GetVisitSummaryForBilling(visitId)` | IDs, status, times, diagnosis count; no clinical text; not audited |
| `ListPatientVisits(patientId, viewer)` | history, newest first, audited |
| `IsVisitOpen(visitId)` | true while the visit exists and is not completed |

VIS reads PAT (`PatientExists`, `IsPatientActive`, `GetAllergies`, `GetPatientDisplayName`), APT (`GetAppointment`) and AUT (`GetStaffProfile`, `ListDoctors`) only through their `index.ts` (`integration/external-adapters.ts`). APT moves the appointment status itself by reacting to `VisitStarted` / `VisitCompleted`; VIS never calls `MarkInConsultation`.

## Events
Emitted after commit, IDs only: `VisitStarted {visitId, appointmentId, patientId}`, `VisitCompleted {visitId, patientId, appointmentId}`, `NoteSigned {noteId, visitId}`. Consumed: none.

## Rules implemented
- BR-VIS-01 one patient + one doctor per visit, appointment optional (walk-in). An appointment must be `checked_in`; one visit per appointment; one open visit per patient + doctor.
- BR-VIS-02 vitals limits are configurable PLACEHOLDERS (CQ-020 open, see below).
- BR-VIS-03 only codes of the local `icd10_codes` table (CQ-021 open, see below).
- BR-VIS-04/05 signed notes are immutable: service guard (409 `NOTE_LOCKED`), `UPDATE ... WHERE status = 'draft'`, CHECK constraint and DB trigger. Corrections are dated addenda.
- BR-VIS-06 only doctors write notes (`notes.write`); only the authoring doctor edits or signs a draft; nurses record vitals.
- Signing needs a chief complaint on the visit (AC-VIS-003-3). `content_mac` = HMAC-SHA256 (hex) of the plaintext body with the derived note-MAC key; every read recomputes it and returns `integrityOk`.
- Completing a visit needs at least one diagnosis (API spec; setting `visits.requireDiagnosisToComplete`, default `true`). Vitals, diagnoses and visit details are read-only after completion; drafts can still be signed and addenda added.

## Vitals limits (CQ-020 OPEN: placeholders, never clinical guidance)
Defaults live in `service/vitals-limits.ts` and equal the CHECK bounds in migration `VIS/001` (temperature 30.0 to 43.0 C, narrowed to match the shared test data). They are data-entry plausibility checks. A clinician-approved set is applied through settings `visits.vitals.<name>.min` / `.max` (names: `systolicMmhg`, `diastolicMmhg`, `heartRateBpm`, `temperatureCx10`, `respiratoryRate`, `spo2Pct`, `weightG`, `heightMm`; integers in API units). Configured values are clamped to the database bounds. `GET /visits/:id` returns `vitalsLimits` and `vitalsLimitsProvisional: true`; the UI labels the ranges as placeholders.

## ICD-10 list (CQ-021 OPEN: sample only)
`data/icd10-sample.ts` seeds 15 rows: 8 well-known public codes (J06.9, I10, E11.9, J00, R50.9, R51.9, K21.9, N39.0) and 7 obviously fake `SAMPLE-nnn` codes. Every row has `source = "SAMPLE - not an official code list (CQ-021 open); replace via CSV import"`; the UI shows a warning that the list is a sample. The 8 real codes and titles must still be verified by the human against the approved list.

### Importing an approved official list
1. Obtain the approved list (for example the official CMS ICD-10-CM release chosen by a doctor) and save the chosen subset as CSV with columns `code,description` (header row optional, comma separated, double quotes for cells containing commas).
2. Call `ImportIcd10Csv(db, csvText, source)` from `src/modules/visits/service/icd10-importer.ts` (for example from a one-off `tsx` script or a future Admin screen). `source` is a mandatory citation (name, version, publisher; at least 10 characters) stored on each row.
3. The result lists `inserted`, `updated` and `rejected` lines (bad code or missing description). Existing codes are updated and re-activated; the import runs in one transaction. Codes absent from the file are left as they are: set `is_active = 0` on the SAMPLE rows once the official list is loaded.

## Extension point for the Prescriptions and Labs tabs
`ui/visit-tabs.tsx` exports `LINK_TABS`. The workspace shows each tab whose `permission` the user holds and renders a link to `/prescriptions?visitId=<id>` and `/prescriptions/labs?visitId=<id>`. RX makes its pages read `visitId` from the query string; no VIS change is needed (edit `LINK_TABS` only to change targets). Other entry points: `/visits?appointmentId=<id>` pre-fills the start form (for the queue), `/visits?patientId=<id>` shows a patient's history (used by the patient record).

## Endpoints (all `/api/v1`)
See `planning/module-reports/VIS.md`. Additive to the API spec: `GET /visits` (open-visit worklist), `POST /visits/:id/diagnoses/:did/primary`.

## Privacy and audit
Clinical text columns (`chief_complaint_enc`, `history_enc`, `examination_enc`, `plan_enc`, `diagnoses.comment_enc`, `clinical_notes.body_enc`, `note_addenda.body_enc`) are AES-256-GCM encrypted with AAD `table.column.rowId`. Audit summaries hold IDs and field names only. Reads of a visit write `visit.read`, `vitals.read` and `note.read`; history writes `visit.history.read` against the patient; all writes are audited inside the same transaction.

## Tests
`npx vitest run src/modules/visits` (see the report for counts and coverage).
