# Settings & Backup (SET)

Status: IMPLEMENTED (US-SET-001..006). Layer 1. Core module: it cannot be disabled (`manifest.core = true`, BR-SET-05).

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`, `ScanFileForCanaries` QA helper). `provides: { settings }` = `SettingsReaderPort` (`GetSetting`, `GetSettingOr`, `GetModuleState`).
- API prefixes: `/settings`, `/modules`, `/backups`, `/retention`, `/encryption`
- Permissions: `settings.manage` (settings, retention review, encryption status), `modules.manage`, `backup.manage`
- Events emitted: `ModuleStateChanged`, `BackupCompleted`, `RestoreCompleted` (IDs only); consumed: none
- Tables: `settings`, `backups_registry` (migration `database/migrations/SET/001-init.sql`, unchanged)

## Endpoints
| Method | Path | Permission | Notes |
|--------|------|-----------|-------|
| GET | `/settings` | settings.manage | `{ items[], values{} }` (typed, with default, group, note) |
| PUT | `/settings` | settings.manage | flat `{ "key": value }` map; all-or-nothing; unknown keys rejected; audit with old -> new values |
| GET | `/modules` | modules.manage | module list with `core`, `enabled` |
| PUT | `/modules/:code` | modules.manage | `{ enabled }`; AUD/AUT/SET -> 422 `BUSINESS_RULE_VIOLATION` |
| POST | `/backups` | backup.manage | `{ passphrase }` (>= 12 chars) -> 201 registry entry |
| GET | `/backups` | backup.manage | registry + backup directory |
| GET | `/backups/status` | backup.manage | maintenance flag + directory |
| POST | `/backups/:id/verify` | backup.manage | `{ passphrase }` -> `{ ok, checks[] }` |
| POST | `/backups/restore` | backup.manage | `{ fileName, passphrase, confirm: "RESTORE" }` |
| GET | `/retention/review` | settings.manage | counts + patient IDs only; never deletes |
| GET | `/encryption/status` | settings.manage | `{ enabled, algorithm, keyId, lastRotation, columnsEncrypted, healthy, columns[] }` |

## Settings (US-SET-001)
Registry in `validation/settings-definitions.ts` (data-model section 8). Defaults are neutral placeholders: tax `billing.taxRateBp = 0` (CQ-019 open), currency `USD`, slot 15 min, retention 10 years, `vitals.ranges = {}` (CQ-020 open). `modules.<code>.enabled` is stored in the same table but is managed only by `ModuleStateService`. Settings are cached in memory and the cache is dropped after every write and after a restore.

## Module switch and the kernel gate (US-SET-002)
`ModuleStateService` stores `modules.<CODE>.enabled`. The kernel (`bootstrap.ts`) builds `IsAdminDisabled` from `ports.settings.GetModuleState(code)`, which SET provides, so the existing module gate returns 503 `MODULE_DISABLED` for the disabled module's API prefixes and `/system/modules` reports it as disabled. Nothing in `src/shared` or `src/app` was changed. Core codes always report `enabled`, even if a stray row exists. Verified end-to-end with the real `BuildApplication` (see report).

## Backup file format (US-SET-003, ADR-009)
`CMSBK1 | salt(16) | iv(12) | PBKDF2 iterations (uint32 BE) | AES-256-GCM ciphertext | tag(16)`. The 38-byte header is the GCM AAD. Plaintext = gzip(container); container = `manifest.json | master key file bytes | SQLite snapshot`. Key = PBKDF2-HMAC-SHA256(passphrase, salt, >= 600000 iterations); lower values are accepted only when `NODE_ENV=test`. The passphrase is never stored or logged. The snapshot is taken with the SQLite online backup API (`db.backup()`), so the live database stays usable. Manifest: `appVersion`, per-module schema versions, `createdAt`, `dbSha256`, `auditHeadHash` (null until AUD exposes `GetHeadHash()` on the audit port), `keyIncluded`. The file is written to `<name>.partial` and renamed, so a failure never leaves a partial `.cmsbk`. Default folder `Documents\ClinicBackups` (config `BACKUP_DIR`, override with setting `backup.directory`). The registry stores the file SHA-256.

## Restore: how the swap works (US-SET-004)
A live `better-sqlite3` handle is shared by every module and cannot be closed and re-opened without restarting the process, and Windows will not replace an open file. So SET replaces the database CONTENT in place, in one transaction, on the same connection (`service/restore-swap.ts`):

1. Maintenance mode on (other modules' API calls get 503 `MAINTENANCE_MODE`; a second backup/restore gets 409).
2. File SHA-256 compared with the registry (a modified file is rejected before decryption: `BACKUP_CHECKSUM_FAILED`).
3. Decrypt (GCM authenticates; wrong passphrase and tampering look the same: `BACKUP_WRONG_PASSPHRASE`) and check the manifest hash.
4. Decrypted DB is written to a private temp folder; `PRAGMA integrity_check` and a schema check (every module's migration version and the table set must equal the running application) run on the temp copy.
5. Synchronous critical section (no request can interleave): automatic safety backup of the current database (`db.serialize()`, encrypted with the same passphrase, file `pre-restore-*.cmsbk`, registered) -> `ATTACH` the verified snapshot -> `PRAGMA foreign_keys = OFF` -> `BEGIN` -> drop triggers (the append-only audit triggers would block `DELETE`) -> replace every table (except `backups_registry`, which is the log of backup files) and `sqlite_sequence` -> re-create triggers -> insert the restore registry row and the audit row (so the audit chain continues from the restored head) -> `PRAGMA foreign_key_check` -> `COMMIT` -> `DETACH`, `foreign_keys = ON`, WAL checkpoint.
6. Any error rolls the whole transaction back, including the trigger DDL (SQLite DDL is transactional): the current data stays untouched and the failure is audited.
7. If the backup's master key differs from `data/keys/master.key` (restoring on a new machine), the restored key is staged, then activated after the swap; the previous key is kept as `master.key.pre-restore-<ms>`. In that case `restartRequired: true`.

What needs a restart: nothing when the key is unchanged (modules read the database live; SET refreshes its own caches). Restart the application when `restartRequired` is true, because other modules hold the old key in memory. The Admin's session usually disappears (sessions are part of the restored data): sign in again.
Limits: restoring a backup made with a different schema version is refused (no downgrade/upgrade path in the MVP); audit-chain verification after restore is not done by SET (see report, "Needs from others"); backups are processed in memory (fine for a clinic-sized database).

## Encryption status and canary scan (US-SET-005)
Field encryption is done by each PHI module's repositories. SET only inspects: `EncryptionRepository` counts, per `*_enc` column, how many stored values are `v1.<keyId>.<iv>.<tag>.<data>` envelopes (values are never read out). `ScanFileForCanaries(path, canaries)` (exported from `index.ts`) scans the raw database file, its `-wal`/`-shm` files or a backup file for plaintext canaries (UTF-8 and UTF-16LE); an empty result means clean.

## Retention (US-SET-006)
`retention.yearsAfterLastEncounter` (default 10, minimum 6, BR-SET-04) and `retention.auditLogYears` (min 6). The review report needs a read-only query registered by PAT/VIS in `ctx.reports`: name `retention.lastEncounterByPatient`, `Execute({})` returns `[{ patientId, lastEncounterAt: ISO | null }]`. Until it exists the report says so and lists nothing. Nothing is ever deleted automatically.

## Folders
`routes/ service/ repository/ validation/ types/ ui/ tests/` (+ `tests/helpers/harness.ts`: real temp SQLite with the kernel migrations, real keys, fake audit port).
