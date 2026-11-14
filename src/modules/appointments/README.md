# Appointments (APT)

Status: SKELETON (Sprint 0). Layer 3.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/appointments`, `/walk-ins`, `/queue`, `/doctors/*/schedule`, `/doctors/*/time-off`, `/doctors/*/slots`
- Permissions: `appointments.read`, `appointments.book`, `appointments.cancel`, `schedules.manage`, `queue.manage`
- Events emitted: AppointmentBooked, AppointmentRescheduled, AppointmentCancelled, PatientCheckedIn; consumed: VisitStarted, VisitCompleted, PatientDeactivated
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (APT)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
