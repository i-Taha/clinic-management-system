# Demo showcase user (CHG-014) - implementation notes

Patch: `planning/demo-showcase/demo-showcase.patch` (made with `git diff --cached HEAD` in the worktree `clinic-demo-work`, branch `demo-showcase`; the code is now in HEAD and in the working tree; the patch file is history).

## Credentials
- Username `demo`, display name "Demo Presenter", role `showcase`.
- Password `Showcase@2026` (13 characters). It passes the real policy (min 12, blocklist, not containing the username). `Demo@12345678` was rejected because it contains the username "demo". Policy was not weakened (proved by a test using the real `PasswordPolicyService` with the real blocklist).
- Works only when `DEMO_SHOWCASE_ENABLED=true`. The flag is OFF by default in the application and in tests; the one-click demo launcher (`START-CLINIC-DEMO.bat`) turns it ON; running the application any other way (`start-clinic.bat`, `npm start`, the test suites) keeps it off. (Correction 2026-12-04, review R2-05: this note first said the launcher did not set the flag; commit 238d2e1 added it to `START-CLINIC-DEMO.bat` on purpose.)

## What changed
- Config: `demoShowcaseEnabled` (env `DEMO_SHOWCASE_ENABLED`, default false) in `src/shared/config/*`; `.env.example`, `docs/configuration.md`.
- Auth: role `showcase` kept outside the six-role arrays (`permission-matrix.ts`: `SHOWCASE_ROLE`, `IsShowcaseRole`, banner text). `SyncRolesAndPermissions` seeds the role and maps it to EVERY permission in the matrix (so permissions added later are included automatically; a test checks equality). Demo user in `demo-accounts.ts` (seeded idempotently by the existing aut-seed) with a placeholder doctor profile (DEMO-LIC-0099) so visits, notes and prescriptions work; it is the only role besides `doctor` allowed to carry a doctor profile (`UserService.ResolveStaff`).
- Flag off: login refused with the generic 401 and audited (`auth.login.failed`, "showcase role disabled", no password or attempted name stored); open sessions stop resolving; role hidden from `GET /roles`; `RoleRepository.Exists` false so create/update with `showcase` returns "Unknown role"; showcase user hidden from `GET /users` and `GET /doctors`; the F-16 default-password notice ignores it.
- Banner: `securityNotice` of login and `/auth/me` = "Showcase account: has every permission, for demonstration only" (existing banner mechanism).
- Reports: `report-access.ts` (all reports, all 15 dashboard widgets for `showcase`), `IsDoctorScoped` also true for showcase so its user-dependent widgets are cached per user. Appointment report is unscoped for showcase. No change for the six roles.
- Seeds: `apt-seed.ts` and `vis-seed.ts` exclude showcase from the doctors that receive seeded schedules/appointments/visits (keeps seeded data identical to before). Consequence: `demo` has no seeded schedule; it can create one (`schedules.manage`).
- Role-id grep review: no other role-specific code paths (nav/route gating is permission based; break-glass is permission based; billing adapter uses the admin user).
- Docs: `specs/security-design.md` new section 4.5 "Demo showcase role (exception)" (placed after 4.3, numbered 4.5 because 4.4 was not present; renumber if wanted), `docs/credentials.md` (demo-only row plus two-user separation-of-duty demo notes), CHG-014 in `planning/change-log.md` (PENDING), KI-23 in `bugs/known-issues-and-risks.md`, auth README line. Constitution untouched.

## Separation of duty (how to demonstrate with two users)
Services enforce these regardless of role, so `demo` is still blocked: refund approved by someone other than the requester (request as `billing1`, approve as `demo` or `admin`); a signed note stays immutable (addenda only); only the author signs (note written by `doctor1` cannot be signed by `demo`, and the reverse).

## Tests
New files: `src/modules/auth/tests/auth-showcase.test.ts` (12 tests), `src/modules/reports/tests/showcase-role.test.ts` (3), `src/shared/config/tests/demo-showcase-flag.test.ts` (2).
Existing tests consciously changed (three one-line edits, meaning updated because a seventh role and ninth user now exist): `auth-rbac.test.ts` (roles = six + `showcase`; every permission also granted to `showcase`; user count 9), `auth-contract.test.ts` (seeded staff list includes `demo`; 4 doctor profiles). Everything else unchanged (user list tests unchanged because the showcase user is hidden while the flag is off).
If the other agent's test-title renames touch `auth-rbac.test.ts` or `auth-contract.test.ts`, the patch hunks there may need manual merging (3 small hunks).

## Verification (real output, worktree)
- `npx tsc --noEmit -p .`: no errors.
- `npm run lint`: 0 errors, 85 warnings (pre-existing style warnings).
- `npm run deps:check`: no dependency violations (522 modules).
- Scoped Vitest auth, reports, settings, app, shared/config: 29 files, 372 tests passed.
- Full `npm test`: 101 files, 1226 tests passed.
- `npm run build`: succeeded (worktree dist).
- Smoke (built app, port 4301, temp DATA_DIR, RATE_LIMIT_ENABLED=false, migrate + seed run first), flag true: login `demo` 200, banner returned, 52 permissions, all 200: /auth/me, /patients, /appointments, /doctors, /visits, /prescriptions, /lab-orders, /invoices, /services, /refunds, /inventory/items, /inventory/alerts, /dashboard (15 widgets), /reports (5), /reports/revenue, /reports/stock, /audit, /audit/verify (ok), /settings, /modules, /users, /roles, /backups, /break-glass. (`/payments` and `/audit/events` are not GET routes; my 404/400 probes were wrong paths, not failures.)
- Smoke, flag false (restart): `demo` login 401 `{"code":"UNAUTHENTICATED","message":"Invalid username or password."}` (identical to a wrong password); admin `GET /roles` = admin, billing_clerk, doctor, nurse, pharmacist, receptionist; `GET /users` 8 users without `demo`.
- App stopped (graceful stop flag), temp data folder deleted, no process left on port 4301.

## Not done / caveats
- The flag is OFF by default in the application and in tests; the one-click demo launcher (`START-CLINIC-DEMO.bat`) turns it ON; running the application any other way (`start-clinic.bat`, `npm start`, the test suites) keeps it off. So in the normal demo flow the account is live (loopback only, synthetic data). `start-clinic.bat` stays free of the flag.
- With the flag off the hidden `demo` user is also not found by id: `GET /users/:id`, update, activate, deactivate and password reset answer 404 (`UserService.Require`), and role assignment of `showcase` answers "Unknown role" (R2-13, tests in `auth-showcase.test.ts`). A startup log line names the flag when it is on (no secrets).
- With the flag on, an Admin (`users.manage`) can assign the showcase role to any user via the user screens; accepted for demo mode and documented (KI-23). The user admin UI shows the specialty field only for the Doctor role, not for showcase.
- Writes as `demo` were not exercised in the smoke test (reads of every module only); write paths are covered by the existing module tests via permissions.
- Startup log warns about default passwords including `demo` while the flag is on (expected).
