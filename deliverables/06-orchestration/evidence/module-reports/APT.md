# Module report - M3 APT (Appointments)

Developer agent, 2026-11-14. Folder `src/modules/appointments`. Every command below was actually run; results are real.

## Story status
| Story | Status | Evidence (tests in `src/modules/appointments/tests/`) |
|-------|--------|-------------------------------------------------------|
| US-APT-001 schedules and availability | Done (API + editor UI) | schedule.test.ts: Admin saves Mon-Fri rules + audit in tx; `{rules}` and bare-array bodies; PUT replaces; SET default slot length (20) and fallback 15 when invalid; end<start field error `rules.0.endTime`; end==start and block shorter than a slot rejected, one-slot block accepted; overlapping blocks flagged on the second (`rules.1.startTime`); back-to-back / other weekday / disjoint effective ranges accepted; malformed time/weekday/slot 4 and 121/unknown key/effectiveTo<From rejected; 404 unknown doctor, 400 bad id; reception/nurse/doctor 403; slot generation (12 slots 09:00-11:45, 30 min slots, Saturday none, partial last slot dropped, past slots hidden, time off removes slots, booked slots hidden); time-off add/list/remove/audit, end<start rejected, `affectedAppointments` reported without cancelling |
| US-APT-002 book appointment | Done (API + booking dialog with patient search and slot picker) | booking.test.ts: 201 Scheduled, audit in same transaction (no reason in audit), `AppointmentBooked` after commit; reason encrypted at rest and decrypted on read; past rejected (BR-APT-04), "now" boundary; deactivated patient 422 BR-APT-08, unknown patient/doctor 404; outside availability (before open, after close, weekend, misaligned, seconds); first/last slot ok, next not; time off blocks; strict validation (6 cases); only Receptionist may book (doctor/nurse/admin/billing 403); audit failure rolls the booking back and no event is published |
| US-APT-003 reschedule and cancel | Done | booking.test.ts: reschedule creates linked appointment, old Cancelled ("Rescheduled"), slot freed, `AppointmentRescheduled`; to another doctor; conflict leaves the original untouched; past / outside availability rejected; only Scheduled can be rescheduled (Completed -> 422), unknown 404; cancel with reason (trimmed, stored, audited with reason, `AppointmentCancelled`); Admin may cancel; empty/missing/whitespace/501-char reason 400 with field error; Completed and already-Cancelled cannot be cancelled; nurse/doctor 403; configurable cut-off (disabled by default) |
| US-APT-004 conflict prevention | Done | booking.test.ts: same doctor+time 409 `SLOT_CONFLICT`; two simultaneous requests -> exactly one 201 and one 409, one row; DB unique index rejects a direct duplicate insert; cancelled frees slot; same patient with another doctor at same/overlapping time 409 `PATIENT_CONFLICT`; 30-min vs 15-min overlap detected; back-to-back adjacent slots accepted |
| US-APT-005 walk-in, check-in, daily queue | Done (API + queue board UI, refresh 10 s) | queue-status.test.ts: check-in -> Checked-in, queue number 1, audit in tx, `PatientCheckedIn`; nurse yes / doctor 403; numbers per arrival and queue ordered by arrival not appointment time; numbers restart next day, filter by date and doctor; cancelled / already checked-in rejected; not-today and deactivated patient rejected; unknown 404; failed audit rolls back the queue number; walk-in creates Checked-in `walk_in` entry outside availability, reason encrypted, shares the day counter, rejects inactive/unknown patient and doctor and patient overlap (409), only queue.manage roles |
| US-APT-006 status flow and no-show | Done | status-machine.test.ts (full 6x6 matrix, backward move 422 BR-APT-06, terminal states); queue-status.test.ts: no-show before start 422 BR-APT-07 / after OK, boundary (-1 min / exact start), grace setting, only Scheduled, doctor/admin 403; Scheduled->Checked-in->In-consultation->Completed through the public functions each audited in tx; skipping/backward rejected; events-public.test.ts: VisitStarted/VisitCompleted handlers (idempotent, system actor audit, forbidden moves logged not thrown), PatientDeactivated flag audit |

## Endpoints (all under /api/v1)
| Method | Path | Permission |
|--------|------|-----------|
| GET | /doctors/:id/schedule | appointments.read |
| PUT | /doctors/:id/schedule | schedules.manage (body: array or `{rules:[...]}`; replaces the weekly rules) |
| GET, POST | /doctors/:id/time-off | schedules.manage (POST 201 returns `affectedAppointments`) |
| DELETE | /doctors/:id/time-off/:toid | schedules.manage |
| GET | /doctors/:id/slots?date= | appointments.read |
| GET | /appointments (?date, from, to, doctorId, patientId, status) | appointments.read (lists omit `reason`) |
| POST | /appointments | appointments.book (201; 409 `SLOT_CONFLICT` / `PATIENT_CONFLICT`; 422 BR-APT-04/08) |
| GET | /appointments/:id | appointments.read (includes decrypted reason) |
| POST | /appointments/:id/reschedule | appointments.book (201, returns the NEW appointment) |
| POST | /appointments/:id/cancel | appointments.cancel |
| POST | /appointments/:id/check-in, /no-show | queue.manage |
| POST | /walk-ins | queue.manage (201) |
| GET | /queue (?date, doctorId) | appointments.read |
`GET /doctors` stays in AUT (already mounted there). Errors use the kernel envelope; business failures are 422 with `rule` (BR-APT-04/05/06/07/08).

## Permissions used
appointments.read, appointments.book, appointments.cancel, schedules.manage, queue.manage. RBAC test: every route x every role without the permission = 403 plus exactly one `rbac.denied` audit row (56 combinations), 401 without a session, `FindUnauthorizedRoutes` empty, route table equals router (15 routes).

## Events
Emitted after commit, ids only: AppointmentBooked {appointmentId, patientId, doctorId}, AppointmentRescheduled {appointmentId (new), previousAppointmentId}, AppointmentCancelled {appointmentId}, PatientCheckedIn {appointmentId} (check-in and walk-in).
Consumed (idempotent): VisitStarted, VisitCompleted, PatientDeactivated.
Audit actions (same transaction as the change via `ports.audit.Record(evt, db)`): schedule.updated, schedule.time_off_added, schedule.time_off_removed, appointment.booked, appointment.rescheduled, appointment.cancelled, appointment.checked_in, appointment.walk_in, appointment.no_show, appointment.status_changed, appointment.patient_deactivated_flagged; reads: appointment.read, appointment.list, queue.read. Summaries carry ids/counts only; the cancel reason is the only free text (stored in the existing `reason` audit field, as designed).

## Public interface (`index.ts`)
`CreateModule`, `manifest`, `GetAppointment(id)`, `MarkInConsultation(id, actorUserId?)`, `MarkCompleted(id, actorUserId?)`, `ListDoctorDay(doctorId, date)` (contract test lists exactly these exports). They return PHI-free `AppointmentSummary` objects and are not audited (ids only). PAT integration: `CreateModule` registers APT's future-appointment check with PAT (`RegisterFutureAppointmentCheck`, BR-PAT-05); a failure there is logged, not fatal.

## Files created
- Module: `index.ts`, `module-factory.ts`, `module.manifest.json` (third nav item "Doctor schedules"), `README.md`, `types/{appointment-types,time-utils}.ts`, `validation/{appointment,schedule}-schemas.ts`, `repository/{appointment,schedule,queue-counter}-repository.ts`, `service/{apt-deps,apt-services,appointment-service,appointment-status-service,appointment-status-machine,appointment-presenter,conflict-service,queue-service,schedule-service,slot-service,real-ports}.ts`, `routes/{appointment,schedule,queue}-routes.ts` + `route-helpers.ts`, `events/{visit-handlers,patient-deactivated-handler}.ts`, `ui/{module-ui,appointments-page,queue-page,schedules-page,schedule-editor,time-off-panel,calendar-views,appointment-actions,booking-dialog,cancel-dialog,walk-in-dialog,patient-picker,apt-api,format}.ts(x)` + `appointments.css`, `tests/*` (8 test files + `helpers/apt-test-kit.ts`).
- Outside the module: `database/seeds/steps/apt-seed.ts` (filled; registration in `steps/index.ts` already existed) and this report. No migrations were added (schema-sync untouched).

## Commands run and results
- `npx vitest run src/modules/appointments` -> 8 files, **103 tests passed**.
- Coverage (`--coverage.include='src/modules/appointments/service/**'`): **97.19% statements / 83.06% branches / 99.05% functions / 97.83% lines** (target >= 80%).
- `npx eslint src/modules/appointments database/seeds/steps/apt-seed.ts` -> **0 errors, 14 warnings** (all `max-lines-per-function` / `complexity` in React page/dialog components, one `complexity` 11 in `AppointmentRepository.List`, one `max-lines-per-function` for the test kit factory). Not refactored further.
- `npx tsc --noEmit -p .` -> no errors in APT files.
- `npx depcruise src database --config .dependency-cruiser.cjs` -> no violations (426 modules). (An early run flagged UI -> service imports of time helpers; fixed by moving them to `types/time-utils.ts`.)
- `npx vite build` into a scratch folder -> UI compiles (APT chunk builds without errors).
- Throw-away integration test (deleted afterwards) through the REAL kernel with REAL AUT + PAT + APT modules: ran AUT, PAT and APT seeds, `GET /doctors`, listed the 15 seeded appointments (patient names resolved through real `GetPatientDisplayName`), fetched slots, booked a free slot (201) and got 409 on the duplicate, `GET /queue` 200. All passed.
- `npx vitest run src/app` -> 2 failures, both in `application.test.ts` and not caused by APT: `/patients/_status` (PAT skeleton route no longer exists) and `placeholder login ... 501` (AUT is real now). They need updating by the QA/kernel owner. The module-loader tests and the "all modules load as ok" test pass with APT loaded.
- UI was only compile-checked (vite build) and never opened in a browser; no axe or Playwright run.

## Defects found
- None in kernel code. `src/app/tests/application.test.ts` has 2 stale skeleton assertions (see above), severity low.
- Observation (PAT, low): `GetPatientDisplayName` is audited as a patient read per call, so listing N appointments writes N `patient.read` audit rows (APT caches per request, so one per distinct patient). Acceptable for G-14, noisy for large days.

## Deviations from specs (with reasons)
1. **No-show timing**: BR-APT-07/AC say "after the scheduled start time"; the old TC text says "after slot end". Implemented as start time plus `appointments.noShowGraceMinutes`. SET defines that setting with default 30, so in the full system the effective default is 30 minutes after start (APT's own fallback, used only when SET is unavailable, is 0 = exactly the start time). Confirm with BA which default is intended.
2. **Queue refresh 10 s** (task brief) instead of 30 s (A33 / AC-APT-005-3 says "within 30 seconds"; 10 s satisfies it).
3. **Cancellation cut-off** (api-specification says "pending BA"): implemented as setting `appointments.cancellationCutoffMinutes`, default 0 = disabled; applies to everyone including Admin. The setting is not defined in SET yet (APT falls back to 0 when it is unknown or SET throws).
4. **Status flow**: strictly BR-APT-06. Checked-in appointments cannot be cancelled or marked no-show (only Scheduled can). If the clinic wants a checked-in patient who leaves to be closed, a rule is needed (open question).
5. **"Flag future appointments" on PatientDeactivated** is done without a schema change: the DTO carries `patientInactive` (computed live from PAT) and the handler writes an audit row `appointment.patient_deactivated_flagged` with the count. No new column, so no new migration and the schema-sync test stays green.
6. **Queue number scope**: one counter per local date for the whole clinic (`counters` row `queue-YYYY-MM-DD`), not per doctor; the board can filter by doctor but numbers stay unique per day.
7. **Reschedule** follows the API spec (new linked appointment, old one Cancelled with reason "Rescheduled"); only `AppointmentRescheduled` is emitted (no extra `AppointmentCancelled`). Response status is 201 (a new resource).
8. **Walk-ins** skip availability (BR-APT-04) and doctor-overlap, but are rejected when the patient already has an overlapping active appointment (409 `PATIENT_CONFLICT`); a walk-in occupies [now, now + default slot) for the doctor, so that slot is no longer bookable.
9. **Time zone**: weekly rules are clinic-local wall-clock times using the machine's local time zone (one clinic, one machine); appointments are stored as UTC instants. DST transitions inside a booking day are not specially handled.
10. `PUT /doctors/:id/schedule` accepts the bare array of the API spec or `{ rules: [...] }` (the UI sends the object form).
11. `cancel_reason` is plain text in the schema (not `_enc`); the UI tells the user not to type clinical details. Visit `reason` is encrypted (`reason_enc`, AAD `appointments.reason_enc.<id>`).
12. Seeded weekly hours (Mon-Fri 09:00-12:00 and 13:00-17:00, 15 min) are PLACEHOLDER demo values, not clinic data.

## Needs from others
- **PAT**: `index.ts` currently has no search function; the booking dialog therefore calls PAT's HTTP API (`GET /patients?q=...&active=true`) from the browser, which keeps masking and audit in PAT and needs no backend coupling. If a server-side `SearchPatients` is wanted later, add it to `patients/index.ts`. PAT's `RegisterFutureAppointmentCheck` is already used.
- **SET**: define `appointments.cancellationCutoffMinutes` (integer, 0 disables; default 0) next to `appointments.defaultSlotMinutes` / `appointments.noShowGraceMinutes` (decide the intended no-show default, see deviation 1).
- **Specs owner**: A33 (30 s) vs 10 s queue refresh; BR-APT-07 vs TC-APT-022 wording (start vs slot end); `AppointmentCancelled`/queue event payloads are used exactly as in `shared/events/event-types.ts`.
- **QA / kernel owner**: update the 2 stale skeleton assertions in `src/app/tests/application.test.ts`; write Playwright journeys (book, reschedule, cancel, walk-in, queue board) and axe runs for the 3 APT pages; APT UI nav now has 3 items (Appointments, Queue, Doctor schedules).
- **VIS**: call `MarkInConsultation` / `MarkCompleted` or simply publish `VisitStarted` / `VisitCompleted` with the `appointmentId`; APT moves the status (idempotent). A visit started for a still-Scheduled (not checked-in) appointment is logged and skipped, not auto-checked-in.
- **RPT**: appointment counts need a `ReportQueryPort` from APT; not implemented here (not in the stories).

## Open questions
- Cancellation cut-off rule and whether Admin may override it.
- Should a Checked-in patient be cancellable / markable as left without being seen? Needs a status rule.
- Should walk-ins be restricted to doctors who are on duty (inside a schedule block, not on time off)?
- Per-doctor vs clinic-wide queue numbering.
- Default no-show grace (0 vs SET's 30 minutes).
