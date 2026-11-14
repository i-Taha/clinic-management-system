# Patients (PAT)

Status: SKELETON (Sprint 0). Layer 2.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/patients`
- Permissions: `patients.read`, `patients.read_full`, `patients.create`, `patients.update`, `patients.deactivate`, `allergies.read`, `allergies.manage`, `consents.manage`
- Events emitted: PatientRegistered, PatientUpdated, PatientDeactivated, PatientReactivated; consumed: -
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (PAT)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
