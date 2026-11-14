# Clinical Visits (VIS)

Status: SKELETON (Sprint 0). Layer 4.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/visits`, `/icd10`, `/notes`, `/patients/*/visits`
- Permissions: `visits.read`, `visits.start`, `visits.write`, `vitals.write`, `diagnoses.write`, `notes.write`, `notes.sign`, `notes.addendum`
- Events emitted: VisitStarted, VisitCompleted, NoteSigned; consumed: -
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (VIS)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
