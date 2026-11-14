# Module report: M10 SET (Settings & Backup)

Date: 2026-11-14. Folder: `src/modules/settings`. Developer agent. Design notes (restore swap, backup format): `src/modules/settings/README.md`.

## Story status
| Story | Status | Evidence (tests in `src/modules/settings/tests/`) |
|-------|--------|------------------------------------------------|
| US-SET-001 settings service + UI | Done | `settings-service.test.ts` (51 incl. boundaries): defaults (tax 0 bp, USD, 15 min), valid save + audit with old -> new, slot 0 rejected with field error, all-or-nothing, unknown keys, working hours, rollback when audit fails, 403 for non-admin (`rbac-contract.test.ts`). `provides: { settings }` with `GetModuleState` (contract test). UI: Clinic profile / Operations / Security tabs. |
| US-SET-002 module switch + UI | Done | `module-state.test.ts`: disable/enable, `ModuleStateChanged` published, data kept, core AUT/AUD/SET refused (422, audited as denied), stray stored value cannot disable core. Kernel gate verified end-to-end with the real `BuildApplication` + `ModuleLoader` in a temporary integration test (PAT `/patients/ping` 200 -> 503 after `PUT /modules/PAT {enabled:false}` -> 200 after re-enable; `PUT /modules/AUT` 422); the test imports `src/app` so it was NOT kept in the module (depcruise rule). Copy at `C:\Users\GZ\AppData\Local\Temp\claude\f797b44f4968750f\60d7a735-9e16-4e5a-a812-48492145d179\scratchpad\set-gate-integration.test.ts` for QA to adapt under `src/app/tests/integration/`. UI: Modules tab. |
| US-SET-003 encrypted backup | Done | `backup-create-verify.test.ts`, `backup-crypto.test.ts`: file + manifest + SHA-256 + registry + audit + `BackupCompleted`; header CMSBK1; no SQLite header / canary names in the file (TC-SET-008); unwritable folder gives `BACKUP_FOLDER_UNAVAILABLE`, no file, failed registry row (TC-SET-007); verify OK / wrong passphrase / modified file / deleted file; >= 600000 iterations enforced outside test (downgrade protection), 600000 round-trip. UI: Backup tab. |
| US-SET-004 restore | Done (with documented limits) | `restore.test.ts` (19): round trip on a real temp WAL database incl. encrypted PHI still decryptable, triggers/AUTOINCREMENT intact, caches refreshed, safety backup created and itself restorable, registry preserved, `RestoreCompleted`; tampered file -> checksum failure, DB untouched, no safety backup (TC-SET-010); wrong passphrase (TC-SET-011); missing/truncated/foreign file; schema mismatch; integrity-check failure; manifest hash mismatch; FK violation inside the swap rolls back completely incl. trigger DDL; confirm word + path traversal rejected; key replacement; concurrent restore -> 409. Limits: no schema upgrade path; audit-chain verification after restore not done by SET (see Needs from others). |
| US-SET-005 encryption status | Done | `encryption-retention.test.ts`: status counts per `_enc` column, detects plaintext in an `_enc` column, no values returned; `ScanFileForCanaries` (raw DB, `-wal`, backup file) finds a planted plaintext and finds nothing in properly encrypted data. Field encryption itself stays in each PHI module's repositories. |
| US-SET-006 retention | Done | settings: default 10, min 6 (5 rejected, 6 accepted, audited); `retention.auditLogYears` min 6; review report (boundary at cutoff, 500-ID cap, malformed source ignored, never deletes, audited). Data source is not available yet (see Needs from others). UI: Retention tab. |

## Endpoints
`GET/PUT /settings`; `GET /modules`, `PUT /modules/:code`; `POST/GET /backups`, `GET /backups/status`, `POST /backups/:id/verify`, `POST /backups/restore`; `GET /retention/review`; `GET /encryption/status`. (Spec table: `GET/PUT /modules[/:code]` is implemented as list + `PUT /modules/:code`.)

## Permissions used
`settings.manage` (settings, retention review, encryption status), `modules.manage`, `backup.manage`. Every route has `Authorize`; `FindUnauthorizedRoutes` returns `[]`; data-driven RBAC test: 11 routes x (anonymous 401, other permissions 403 + `rbac.denied` audit).

## Events
Emitted (after commit, IDs only): `ModuleStateChanged {code,state}`, `BackupCompleted {backupId}`, `RestoreCompleted {backupId}`. Consumed: none.
Audit actions: `settings.update`, `module.state.change` (success/denied), `backup.create`, `backup.verify`, `backup.restore` (success/failure), `retention.review`, `encryption.status.read`; each written with `ctx.ports.audit.Record(evt, db)` inside the same transaction as the change.

## Files created / changed
- `src/modules/settings/index.ts`, `module.manifest.json` (`core: false -> true`), `README.md`
- `types/` settings-types, backup-types, module-catalog
- `validation/` settings-definitions, settings-schemas, backup-schemas
- `repository/` settings-repository, backup-registry-repository, encryption-repository
- `service/` settings-service, settings-codec, module-state-service, backup-crypto, backup-container, backup-files, backup-inspector, backup-service, restore-service, restore-swap, staged-database, maintenance-state, encryption-status-service, plaintext-scan, retention-service, audit-events
- `routes/` settings-routes, backup-routes, insight-routes, maintenance-gate, route-helpers
- `ui/` module-ui.tsx, settings-page, settings-form-tab, working-hours-editor, modules-tab, backup-tab, insight-tabs, use-api-resource, settings.css
- `tests/` 7 test files + `helpers/harness.ts`, `helpers/data-helpers.ts`
- `database/seeds/steps/set-seed.ts` (idempotent `INSERT OR IGNORE` of demo clinic profile; tax stays 0). Registration line in `steps/index.ts` already existed.
- This report. No changes to `src/shared`, `src/app`, other modules, migrations, specs.

## Commands run (real results)
- `npx vitest run src/modules/settings --coverage` : 7 files, 124 tests passed. Coverage of `service/**`: statements 95.15%, branches 86.86%, functions 100%, lines 95.97% (target 80%).
- `npx eslint src/modules/settings database/seeds/steps/set-seed.ts` : 0 errors, 6 warnings (React components over 60 lines / complexity 10 in `backup-tab.tsx` (BackupTab, PassphraseDialog), `modules-tab.tsx`, `settings-form-tab.tsx`; no warnings in server code).
- `npx tsc --noEmit -p .` : 0 errors in SET files.
- `npx depcruise src/modules/settings database/seeds/steps/set-seed.ts --config .dependency-cruiser.cjs` : no dependency violations (76 modules).
- UI was type-checked and linted only; it was not rendered in a browser and `vite build` was not run (shared `dist`).

## Defects found
- None in the kernel. Observation (low): the `module.manifest.json` skeleton had SET `core: false`, which would let the kernel gate disable SET if a stray row existed; changed to `true` (matches BR-SET-05); `GetModuleState` also forces core codes to `enabled`.
- (Medium, design risk, open) Restoring a backup replaces `users`/`sessions` too, so the Admin's own session normally ends after a restore; documented in UI and README.

## Deviations from specs (with reasons)
1. Restore swaps database content in place via ATTACH + single transaction instead of replacing the file: a live `better-sqlite3` connection is shared by all modules and the file cannot be replaced while open on Windows. Same guarantees (atomic, failure leaves DB untouched); documented in README. `backups_registry` is preserved across a restore on purpose.
2. Safety backup uses `db.serialize()` (synchronous, consistent snapshot) inside the swap critical section rather than the async online-backup API, so no write can slip in between safety copy and swap. Regular backups use `db.backup()` as required.
3. No `module_state` table exists in the schema; the switch is the settings key `modules.<CODE>.enabled` (data-model section 8 lists exactly this key), so no new migration was needed.
4. `backup.retainCount` (data-model section 8) not implemented: nothing in the MVP prunes backups (never auto-delete), so it would be dead configuration. `retention.auditLogYears` added for TC-SET-018 (audit retention min 6).
5. `PUT /settings` takes the flat key/value map from the API table (not wrapped). `billing.taxRateBp`, not a percent, as in data-model (test data `taxRatePercent: 8.25` in data.json is a test value; production default 0 per CQ-019).
6. Restore does not run audit-chain verification (spec section 9 lists it): AUD exposes no verify/head API on the audit port (see below). Schema check is strict equality (no migration of older backups).
7. `security.pbkdf2Iterations` is stored (min 600000) but AUT reads iterations from config at start-up; it applies after restart only.

## Needs from others
- AUD / kernel: optional `GetHeadHash(): string | null` on the audit port implementation (SET already duck-types it; manifest `auditHeadHash` is `null` until then) and a verify capability (`VerifyChain(db)`) so restore can verify the audit chain on the restored data before commit. Cleaner: add both to `AuditPort` in `src/shared/contracts`.
- PAT/VIS: register a read-only query in `ctx.reports` named `retention.lastEncounterByPatient` returning `[{ patientId, lastEncounterAt: ISO|null }]` (max over visits/appointments, falling back to registration date) so the retention review has data. SET must not read foreign tables.
- AUT: read `security.*` values via `ctx.ports.settings.GetSettingOr` (session timeout, lockout, password length) if they should be admin-configurable; the keys exist with the same defaults as the config.
- APT/BIL/INV/VIS consumers: read `appointments.defaultSlotMinutes`, `appointments.noShowGraceMinutes`, `billing.taxRateBp`, `billing.maxDiscountPercent`, `billing.currency`, `inventory.nearExpiryDays`, `vitals.ranges` (JSON string through the port) through `ports.settings`.
- Shell/UI: nav refresh after a module is disabled (UI text says "after the next page reload"); sign-in redirect after restore relies on the shell's 401 handler.
- QA: integration test for the gate (scratchpad copy above); a TC-SET-015 style key-missing startup test belongs to the kernel (`KeyMissingError`), not to SET.

## Open questions
- CQ-019 tax basis remains open (tax 0 bp). CQ-020 vitals ranges remain open (`vitals.ranges` empty).
- Should the backup passphrase minimum (12 characters, chosen to match the password policy) be confirmed?
- Should an Admin be allowed to restore a backup whose schema is older (needs migration-forward logic) in a later sprint?
