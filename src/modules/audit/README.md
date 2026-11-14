# Audit & Compliance (AUD)

Status: SKELETON (Sprint 0). Layer 1, core module.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/audit`
- Permissions: `audit.read`, `audit.verify`, `audit.export`
- Events emitted: AuditIntegrityFailed; consumed: -
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (AUD)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
