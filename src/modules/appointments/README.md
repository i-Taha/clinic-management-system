# Appointments (APT, M3)

Status: implemented (stories US-APT-001..006). Layer 3. Report: `planning/module-reports/APT.md`.

- Public interface (`index.ts`): `CreateModule(ctx)`, `manifest`, `GetAppointment(id)`, `MarkInConsultation(id, actorUserId?)`, `MarkCompleted(id, actorUserId?)`, `ListDoctorDay(doctorId, date)`. The last four return PHI-free summaries (ids, times, status, queue number) and are not audited.
- API prefixes: `/appointments`, `/walk-ins`, `/queue`, `/doctors/:id/schedule|time-off|slots` (the doctor list `GET /doctors` is owned by AUT).
- Permissions: `appointments.read`, `appointments.book`, `appointments.cancel`, `schedules.manage`, `queue.manage`.
- Events emitted (after commit, ids only): `AppointmentBooked`, `AppointmentRescheduled`, `AppointmentCancelled`, `PatientCheckedIn`. Consumed: `VisitStarted` (Checked-in -> In-consultation), `VisitCompleted` (-> Completed), `PatientDeactivated` (audit flag; new bookings are blocked live by BR-APT-08).
- Collaborators: PAT (`PatientExists`, `IsPatientActive`, `GetPatientDisplayName`, `RegisterFutureAppointmentCheck`) and AUT (`ListDoctors`) through `service/real-ports.ts`; tests inject fakes via `module-factory.ts`. Settings read through `ports.settings`: `appointments.defaultSlotMinutes` (15), `appointments.noShowGraceMinutes` (0 here when SET is unavailable), `appointments.cancellationCutoffMinutes` (0 = disabled, open question).

## Rules in one place
- Slots: weekly rules per doctor (local clinic time), grid-aligned, minus time off, minus booked slots. Duration = slot length of the matching rule.
- Conflicts (doctor and patient overlap) are checked inside the booking transaction; the partial unique index `ux_appointments_doctor_slot` is the hard backstop (mapped to 409 `SLOT_CONFLICT`).
- Status machine: `service/appointment-status-machine.ts` (BR-APT-06). Reschedule = old appointment Cancelled (reason "Rescheduled") + new linked appointment.
- Queue numbers: one counter per local date (`queue-YYYY-MM-DD`), shared by all doctors.
- `types/time-utils.ts` holds pure clinic-local time helpers shared by service and UI.
- UI: `ui/module-ui.tsx` (calendar day/week, queue board refreshing every 10 s, doctor schedule editor, booking/walk-in/cancel dialogs). The patient picker calls PAT's HTTP search (`GET /patients`).
