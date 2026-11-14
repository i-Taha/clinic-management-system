# Module developer guide (read before touching any module)

Authoritative rules: `specs/constitution.md`, `specs/guardrails.md`, `specs/architecture.md`, `specs/component-design.md`, `specs/api-specification.md`, `specs/security-design.md`.

## Folder convention (one per module in `src/modules/<folder>/`)
```
index.ts                 PUBLIC interface: exports `manifest` and `CreateModule(ctx)`; other modules may import ONLY this file
module.manifest.json     code, layer, apiPrefixes, permissions, events, UI nav items
routes/ service/ repository/ validation/ types/ events/   one responsibility per file, kebab-case
ui/module-ui.tsx         exports `moduleUi: ModuleUi` ({ code, navItems, routes }) - lazy-loaded by the shell
tests/                   *.test.ts (Vitest) - unit, API (supertest) and contract tests
README.md
```
Naming: camelCase variables/params/properties, **PascalCase functions and methods**, kebab-case files, UPPER_SNAKE constants, snake_case only inside SQL (alias to camelCase in queries: `SELECT first_name_enc AS firstNameEnc`). React hooks keep `useXxx`.
Dependency rules (enforced by `npm run deps:check`): modules never import `src/app/*`; other modules only via their `index.ts`; cross-module data via ports/events.

## `ModuleContext` (src/shared/module-api) - what `CreateModule(ctx)` receives
| Member | Purpose |
|--------|---------|
| `code` | module code (`'PAT'`...) |
| `config` | validated `AppConfig` (timeouts, lockout, pbkdf2 iterations, forcePasswordChangeOnFirstLogin...) |
| `db` | the single `better-sqlite3` connection (`Db`). Use prepared statements with `?` params only |
| `logger` | structured logger (`Info/Warn/Error/Debug`); sensitive keys are redacted; never log PHI |
| `events` | typed `EventBus` (`Subscribe` is done via `ClinicModule.subscriptions`); publish via `ctx.Publish(name, payload)` AFTER commit |
| `ports` | forwarding proxies: `audit.Record(event, db?)`, `settings.GetSetting/GetSettingOr/GetModuleState`, `session.ResolveSession`, `prescriptionReader`, `prescriptionDispenseCallback` |
| `clock` / `ids` | `Now()/NowIso()` and `NewId()` (UUID v4); inject for testability |
| `http` | `CreateRouter()`, `Authorize(permission)`, `RequireSession()`, `Validate({body,query,params})`, `SendOk(res,data,meta?,status?)` |
| `crypto` | `cipher` (FieldCipher: `Encrypt/Decrypt(value, 'table.column.rowId')`), `blindIndex`, `passwordHasher`, `keys` (audit/note HMAC keys) |
| `reports` | `Register(ReportQueryPort)` for RPT queries (RPT never reads foreign tables) |
| `WithTransaction(fn)` | one SQLite transaction; write the audit row INSIDE it (`ports.audit.Record(evt, db)`) |
| `Publish(name, payload)` | emit a domain event (IDs only, no PHI) after commit |

`CreateModule` returns `ClinicModule`: `{ code, manifest, router?, provides?, subscriptions?, Shutdown? }`.
- `provides`: port implementations this module supplies. **AUD -> `audit`**, **AUT -> `session`**, **SET -> `settings`**, **RX -> `prescriptionReader` + `prescriptionDispenseCallback`**.
- `subscriptions`: `[{ event: 'VisitCompleted', handler }]` (handlers must be idempotent; failures are isolated).

## Routes
Mount under paths exactly as in `specs/api-specification.md` (the shell mounts routers at `/api/v1`). **Every route needs `ctx.http.Authorize('<permission>')` (or `RequireSession()`)** - deny by default; `FindUnauthorizedRoutes` (shared/http) is run in tests. Validate every input with Zod (`.strict()`), respond with `SendOk` or throw `AppError` (`shared/http`): `AppError.Validation/NotFound/Conflict/Forbidden/BusinessRule`. Never return stack traces or PHI in errors.
Login (`POST /auth/login`) is the only public route; the shell's `SessionAuth` and `CsrfProtection` already handle cookie lookup (via `ports.session`), CSRF header check, rate limiting and the module gate (503 when disabled/degraded).
Set the session cookie with `BuildSessionCookie` / `BuildClearSessionCookie`; CSRF token hashes with `HashCsrfToken` (all in `shared/http`).

## Database
Tables are created by `database/migrations/<CODE>/NNN-name.sql` (already split from `specs/database-schema.sql`). Add NEW migrations as `002-...sql`; never edit an applied one (checksums are verified). Keep `specs/database-schema.sql`, `specs/erd.mmd` and the migrations in sync (the schema-sync test fails otherwise). PHI columns end with `_enc` (use `ctx.crypto.cipher`), blind indexes with `_bidx` (use `ctx.crypto.blindIndex`).
Counters: `NextCounterValue(db, 'mrn')` + `FormatNumber('MRN', n)` from `shared/db`.

## Seeds
Add `database/seeds/steps/<module>-seed.ts` exporting a `SeedStep` and register it in `database/seeds/steps/index.ts`. Synthetic data only; steps must be idempotent.

## UI
`ui/module-ui.tsx` exports `moduleUi`. Use `shared/ui-kit`: components (Button, TextField, SelectField, DataTable, Modal, ConfirmDialog, Tabs, Banner, Badge/SimulatedBadge, Skeleton, EmptyState, PrintLayout, ToastContext via `useContext`) and the API client `api.Get/Post/Put/Patch/Delete` (envelope + CSRF handled; throws `ApiError` with `code`, `message`, `fieldErrors`). The logged-in user/permissions are available via the shell's `useAuth` only inside the shell; modules receive what they need through the API (`GET /auth/me`) or props. No inline styles (CSP); put CSS in a module `ui/<module>.css` imported by `module-ui.tsx`. Animations <= 250 ms, respect reduced motion.

## Testing
Vitest in `tests/`. For API tests use `BuildApplication` from `src/app/bootstrap` ONLY in test files of `src/app/tests` (modules must not import `src/app`); module tests instead build a tiny Express app with the module's router + fake ports (see `src/shared/testing/` helpers when added) or run through `supertest` in `src/app/tests/integration/<module>.test.ts` owned by the QA agent.
