# Reports & Dashboard (RPT)

Status: SKELETON (Sprint 0). Layer 6.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/dashboard`, `/reports`
- Permissions: `reports.view`, `reports.export`
- Events emitted: -; consumed: PatientRegistered, AppointmentBooked, InvoiceIssued, PaymentRecorded
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (RPT)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
