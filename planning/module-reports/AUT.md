# Module report - M1 AUT (Authentication & Users)

Developer agent, 2026-11-14. Folder `src/modules/auth`. All commands below were actually run; results are real.

## Story status
| Story | Status | Evidence (tests in `src/modules/auth/tests/`) |
|-------|--------|-----------------------------------------------|
| US-AUT-001 login/logout | Done (backend + login UI is the shell's) | auth-login.test.ts: valid login contract + cookie flags, generic identical error for wrong password / unknown user, deactivated user, strict body validation, logout revokes + clears cookie + audit + event, CSRF required, /auth/me, /auth/csrf, 3-session cap, rate limit 5/min (429 on 6th), rehash on login |
| US-AUT-002 RBAC + session port | Done | auth-rbac.test.ts: seeded roles/permissions equal the matrix for every permission, least-privilege spot checks, seed idempotent, `FindUnauthorizedRoutes` clean (only `POST /auth/login` public), 401 on every route without session, every route x every role lacking the permission returns 403 AND an `rbac.denied` audit row, forced-password-change gate; auth-contract.test.ts: session port valid/expired/none |
| US-AUT-003 user management | Done (backend + UI) | user-management.test.ts: create/audit/login, duplicate username (case-insensitive) field error, username 2/3/32/33 boundaries, role/policy validation, salted distinct hashes, list filters + pagination + unknown param 400, doctors/staff profiles, edit + session revocation on role change, deactivate/reactivate, last-admin rule (BR-AUT-09), reset password (temporary shown once, forces change, unlocks), non-admin 403, audit rollback when audit fails, UserDeactivated subscriber |
| US-AUT-004 password policy + change UI | Done | password-policy.test.ts: 11/12/128/129 boundaries, Unicode counting, blocklist (5,662 entries), username containment, last-5 history, generated temp password complies, change-password success/other sessions revoked/audit, wrong current password counted and locks, data.json weak list rejected |
| US-AUT-005 lockout + idle logout | Done (UI idle timer/warning already in shell `SessionTimer`; server `idleTimeoutSeconds` supplied by /auth/me and login) | auth-login.test.ts: lock after 5 (423 + audit), no unlock before 15 min, unlock after, 4 failures + success resets, configurable limits, idle 15 min -> SESSION_EXPIRED then UNAUTHENTICATED, activity extends, absolute 8 h, reaper, dummy-hash timing equalisation (Verify always called with a real 1000-iteration-format hash for unknown users) |
| US-AUT-006 break-glass | Done, DISABLED by default (flag `security.breakGlassEnabled`, CQ-018 open) | break-glass.test.ts (12 tests): off by default (403 `BREAK_GLASS_DISABLED`, denial audited, no rows, no event), string "false"/throwing settings = off, no grant exposed while off; on: reason >= 15 (14 rejected, 15 accepted), 30 min box (configurable `security.breakGlassMinutes`), audit with breakGlassId + reason, `BreakGlassStarted`, grant in `/auth/me`, roles without permission 403, unknown patient 404 without leftovers, end / supersede, Admin review once, review works while disabled, public checker |

## Endpoints (all under /api/v1)
| Method | Path | Permission |
|--------|------|-----------|
| POST | /auth/login | public (LoginRateLimiter 5/min applied inside the module router) |
| POST | /auth/logout, GET /auth/me, GET /auth/csrf | session only (RequireSession) |
| POST | /auth/change-password | auth.changeOwnPassword |
| GET | /users, /users/:id, /roles | users.read |
| POST | /users | users.manage (201) |
| PATCH | /users/:id | users.manage |
| POST | /users/:id/activate, /deactivate, /reset-password | users.manage |
| GET | /doctors | appointments.read (`id` = staff profile id) |
| POST | /break-glass, /break-glass/:id/end | breakglass.use |
| GET | /break-glass | breakglass.review |
| POST | /break-glass/:id/review | breakglass.review |

Login/me response: `{ user: { id, username, displayName, role (name e.g. "BillingClerk"), roleId, permissions[], mustChangePassword, idleTimeoutSeconds, breakGlass }, csrfToken }` (me returns the user object). Errors: 401 UNAUTHENTICATED generic "Invalid username or password.", 423 ACCOUNT_LOCKED, 400 PASSWORD_POLICY with `fieldErrors`, 409 CONFLICT (duplicate username, with fieldErrors), 422 BUSINESS_RULE_VIOLATION (`rule: BR-AUT-09`), 403 BREAK_GLASS_DISABLED.

## Permissions
Used: users.read, users.manage, auth.changeOwnPassword, appointments.read (/doctors), breakglass.use, breakglass.review. Seeded: all 51 permissions of security-design 4.1 + `auth.changeOwnPassword` = 52 rows (see deviations: the spec text says 50, the table lists 51).

## Events
Emitted (after commit, IDs only): UserLoggedIn, UserLoggedOut, UserDeactivated, BreakGlassStarted. Consumed: UserDeactivated (idempotent session revocation).
Audit actions written (all via `ports.audit.Record(evt, db)`; in the same transaction when a DB write is involved): auth.login.success / auth.login.failed / auth.login.locked / auth.lockout / auth.logout / auth.session.expired / auth.password.changed / auth.password.change_failed / auth.password.change_rejected / user.created / user.updated / user.deactivated / user.reactivated / user.password_reset / breakglass.started / breakglass.ended / breakglass.reviewed / breakglass.denied. RBAC denials (`rbac.denied`) come from the kernel Authorize. Unknown usernames are NOT written to the audit log (a password typed in the username field must not leak); passwords never appear in audit/logs (tested).

## Files created
- Module: `index.ts`, `module.manifest.json` (updated), `README.md`, `data/permission-matrix.ts`, `data/common-passwords.txt`, `types/auth-types.ts`, `validation/auth-schemas.ts`, `repository/{user,session,role,staff-profile,password-history,break-glass}-repository.ts`, `service/{auth,auth-services,auth-public-api,break-glass,common-passwords,password-policy,password,permission,session,user,user-mapper}-service|.ts`, `routes/{auth,user,break-glass}-routes.ts`, `events/user-deactivated-handler.ts`, `ui/{module-ui,users-page,user-form-page,user-detail-page,reset-password-dialog,account-page,emergency-access,break-glass-review-page,user-api}.ts(x)`, `ui/auth.css`, `tests/*` (6 test files + `helpers/auth-test-kit.ts`).
- Outside the module folder: `database/migrations/AUT/002-password-history.sql` (new), `database/seeds/steps/aut-seed.ts` (filled; already registered in `index.ts`), this report.

## Commands run and results
- `npx vitest run src/modules/auth` -> 6 files, **83 tests passed**.
- Coverage (`--coverage` restricted to `src/modules/auth/service/**`): **97.28% statements / 91.66% branches / 98.92% functions / 97.86% lines** (target >= 80%). Whole module incl. routes/repositories 94% statements.
- `npx eslint src/modules/auth database/seeds/steps/aut-seed.ts` -> **0 errors, 9 warnings** (all `max-lines-per-function` / one `complexity` in React page components under `ui/`; JSX bodies of 70-113 lines. Not refactored further; flagged for review).
- `npx tsc --noEmit -p .` -> no errors in AUT files (other modules, e.g. settings tests, currently have their own errors).
- `npx depcruise src database --config .dependency-cruiser.cjs` -> no dependency violations (295 modules).
- `npx vite build` into a scratch folder -> UI compiles (AUT chunk ~29 kB / 8 kB gz incl. ui-kit share).
- A temporary test (deleted afterwards) drove the REAL kernel pipeline (`BuildTestApplication` with the AUT module only): login -> /auth/me -> /users -> logout all returned 200 with Host/CSRF/SessionAuth/port wiring.
- `npx vitest run src/shared/db/tests/schema-sync.test.ts` -> **2 tests FAIL because of my new migration 002** (only difference: table `password_history`). See "Needs from others".

## Defects found
- None in kernel code. Observations (not defects in AUT): `LoginRateLimiter` exists in `shared/http` but `src/app/server.ts` does not mount it, so AUT applies it itself on `POST /auth/login` (limiter is per module instance, keyed by IP; disabled when `config.rateLimitEnabled` is false, i.e. in the test env by default). Severity low.

## Deviations from specs (with reasons)
1. **New table `password_history` (migration 002)**: needed for "reject last 5 passwords" (no table existed). Specs may not be edited by me, so `specs/database-schema.sql`, `specs/erd.mmd`, `specs/data-model.md` are not updated and the schema-sync test fails until they are (Medium, easy fix).
2. **Permission `auth.changeOwnPassword`** added (component-design M1 lists it "all roles"; it is not in the 4.1 matrix). It is what lets non-admin roles reach the /account page through the shell's permission-based nav. Matrix itself is otherwise exact. The spec says "Total 50 permissions" but the table lists 51; seeded all 51.
3. **CSRF token** is derived from the session token (`SHA-256("csrf-v1:" + token)`; only its hash stored) instead of rotating on each `GET /auth/csrf`, so several tabs sharing one session keep working. `GET /auth/csrf` returns the same token for the session.
4. **`/auth/me` `role`** returns the role NAME (`Admin`, `Doctor`, `Nurse`, `Receptionist`, `BillingClerk`, `Pharmacist` as in data.json), plus `roleId`.
5. **Reset password**: `newPassword` is optional; when omitted a 16-character random temporary password is generated and returned once as `temporaryPassword` (AC-AUT-003-4). Reset always forces a change at next login; created users force a change only if `forcePasswordChangeOnFirstLogin` (G-17).
6. **Blocklist** is a 5,662-line generated list of generic common passwords/patterns (>= a few hundred required; security-design says >= 10k) and is documented as a source gap; whole-password, case-insensitive match. Clinic-name rejection (security-design 3) is not implemented (clinic name lives in SET settings; the story only requires username).
7. Break-glass minutes read from optional setting `security.breakGlassMinutes` (default 30); the grant is exposed as `session.breakGlass` and through `RegisterBreakGlassChecker()`; what it overrides stays undefined (CQ-018) - no clinical module consumes it yet. The break-glass request UI lives on the /account page (patient search belongs to PAT) and takes a patient ID.
8. `index.ts` additionally exports `HasPermission`, `GetCurrentUser`, etc. as module-level functions backed by the instance created in `CreateModule` (throws "AUT module is not initialised" if called before the module is loaded).
9. No PHI is stored by AUT (staff data only: license number placeholders `DEMO-LIC-000n`), so there is no `_enc` column and no encryption-at-rest test for this module.

## Needs from others
- **Specs owner**: add `password_history` (id, user_id FK, password_hash, created_at; index `ix_password_history_user(user_id, created_at)`) to `specs/database-schema.sql`, `specs/erd.mmd`, `specs/data-model.md` (SQL is in `database/migrations/AUT/002-password-history.sql`); this turns the schema-sync test green again. Also reconcile the permission count (50 vs 51 vs 52) and add `auth.changeOwnPassword`.
- **SET module**: seed/define settings `security.breakGlassEnabled` (boolean, default false) and optionally `security.breakGlassMinutes` (default 30). AUT reads them through `ports.settings.GetSettingOr` and treats a missing/failed read as disabled/30.
- **Kernel / shell**: (a) the UI shell does not react to `mustChangePassword` (users with the flag get 403 `PASSWORD_CHANGE_REQUIRED` on every non-/auth route and should be redirected to `/account`); `GET /auth/me` already returns the flag. (b) Optionally mount `LoginRateLimiter` globally in `server.ts` (AUT already applies it). (c) `docs/credentials.md` and `data.json` do not contain the extra demo doctors; seeded `doctor2` / `doctor3` use `Doctor2@123456` / `Doctor3@123456` (12+ chars, demo only). (d) The bundled production server (`dist/server/launcher.cjs`) cannot read `data/common-passwords.txt` from inside the bundle: AUT reads it from `<appRoot>/src/modules/auth/data/` and falls back to a 9-entry built-in list with a warning if the file is absent; packaging should ship that file (or add an esbuild `.txt` loader).
- **AUD module**: `audit.Record(evt, db)` must accept the transaction handle and must not throw for normal events (AUT rolls the whole operation back if it throws, which is tested with a fake). Audit rows set `breakGlassId` for break-glass events.
- **PAT / clinical modules**: to honour break-glass call `RegisterBreakGlassChecker().HasActiveGrant(userId, patientId)` from `src/modules/auth` index (always false while disabled). `break_glass_events.patient_id` has a FK to `patients`, so starting break-glass for an unknown patient returns 404.
- **QA agent**: Playwright flows for login/logout/lockout/users/account are not written (UI only compile-checked); no axe run done on the new pages.

## Open questions
- CQ-018 (what break-glass overrides) still open; feature stays off. Should Admin be able to toggle the flag in the Security settings page (SET)?
- CQ-023 assumptions A14-A16 (single role per user, lockout values, last-admin rule) are implemented as the defaults documented in the business rules.
- Should locked accounts hide the lock state (anti-enumeration) instead of HTTP 423? Implemented per API spec (423 `ACCOUNT_LOCKED`).
