# Inventory / Pharmacy (INV)

Status: SKELETON (Sprint 0). Layer 3.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/inventory`, `/dispensations`
- Permissions: `inventory.read`, `inventory.manage`, `inventory.dispense`
- Events emitted: DispensationRecorded, StockLow, StockNearExpiry; consumed: PrescriptionIssued
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (INV)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
