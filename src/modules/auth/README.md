# M1 AUT - Authentication & Users (`src/modules/auth`)

Login/logout, server-side RBAC, session resolver port, user management with staff profiles, password policy, lockout,
break-glass. Stories US-AUT-001..006. Core module (cannot be disabled).

## Public interface (`index.ts`)
`manifest`, `CreateModule(ctx)`, `GetCurrentUser(sessionToken)`, `ListDoctors()`, `GetStaffProfile(staffId)`,
`HasPermission(userId, permission)`, `RegisterBreakGlassChecker()` (returns `{ HasActiveGrant(userId, patientId) }`, always
false while the feature is off). Provides the `session` port (`SessionResolverPort`).

## Endpoints (under `/api/v1`)
`POST /auth/login` (public, 5/min), `POST /auth/logout`, `GET /auth/me`, `GET /auth/csrf`, `POST /auth/change-password`,
`GET|POST /users`, `GET|PATCH /users/:id`, `POST /users/:id/activate|deactivate|reset-password`, `GET /roles`,
`GET /doctors`, `POST /break-glass`, `POST /break-glass/:id/end`, `GET /break-glass`, `POST /break-glass/:id/review`.

## Behaviour worth knowing
- Passwords: PBKDF2 via `ctx.crypto.passwordHasher`; policy min 12 (config `passwordMinLength`), max 128, local blocklist
  `data/common-passwords.txt` (read from `<appRoot>/src/modules/auth/data/`; small built-in fallback if missing), not
  containing the username, not one of the last 5 (table `password_history`, migration 002).
- Lockout: `maxLoginAttempts` failures lock for `lockoutMinutes` (the locked attempt is audited as `auth.login.locked`; the response is the same
  generic 401 as for any other failure, F-07). Unknown users are verified against a real dummy hash (timing equalisation).
- Sessions: 256-bit random token, only its SHA-256 stored; idle `sessionTimeoutMinutes` (15), absolute `sessionAbsoluteHours`
  (8), sliding refresh at most once a minute, max 3 concurrent sessions, revoke on logout / password change / deactivation /
  role change / admin reset. The CSRF token is derived from the session token (stable across tabs; only its hash is stored).
- Break-glass: OFF unless setting `security.breakGlassEnabled` is true (CQ-018 open). Reason >= 15 characters, time box
  `security.breakGlassMinutes` (default 30), review list for Admin. Reviewing existing events works while disabled.
- Roles/permissions are loaded by the seed step (`database/seeds/steps/aut-seed.ts`) from `data/permission-matrix.ts`
  (security-design 4.1 + `auth.changeOwnPassword`). Demo users come from `docs/credentials.md` plus doctor2/doctor3.
- UI: `/users` (list, add, detail, emergency-access review) and `/account` (change password, emergency access request).

- Demo showcase (CHG-014, security-design 4.5): role `showcase` (every permission) and user `demo`, usable only while
  `DEMO_SHOWCASE_ENABLED=true`; otherwise generic login refusal, hidden role/user/doctor entries (also by id: 404), not assignable. `START-CLINIC-DEMO.bat` turns the flag on; every other start keeps it off.

## Tests
`npx vitest run src/modules/auth` (83 tests: login/lockout/idle, RBAC data-driven over all routes, user management,
password policy, break-glass on/off, public contract, seed).
