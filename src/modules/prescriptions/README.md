# Prescriptions & Lab Orders (RX)

Status: SKELETON (Sprint 0). Layer 5.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/prescriptions`, `/lab-orders`, `/visits/*/prescriptions`
- Permissions: `rx.read`, `rx.write`, `rx.print`, `lab.order`, `lab.result`, `lab.read`
- Events emitted: PrescriptionIssued, PrescriptionCancelled, LabResulted; consumed: DispensationRecorded
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (RX)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
