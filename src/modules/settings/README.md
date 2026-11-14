# Settings & Backup (SET)

Status: SKELETON (Sprint 0). Layer 1.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/settings`, `/modules`, `/backups`, `/retention`, `/encryption`
- Permissions: `settings.manage`, `modules.manage`, `backup.manage`
- Events emitted: ModuleStateChanged, BackupCompleted, RestoreCompleted; consumed: -
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (SET)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
