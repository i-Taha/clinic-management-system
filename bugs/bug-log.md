# Bug Log

Every defect found by any agent is logged here immediately (do not batch). Sprint 0 defects are listed below.

## Severity
| Level | Meaning |
|-------|---------|
| Critical | PHI exposure, security bypass, data loss/corruption, audit integrity broken, app cannot start |
| High | Major feature unusable, no workaround, wrong money/clinical data |
| Medium | Feature impaired, workaround exists |
| Low | Cosmetic or minor usability issue |
Priority: P1 fix this sprint, P2 next sprint, P3 backlog. Critical/High open defects block release.

## Status lifecycle
New -> Open -> In-fix -> Fixed -> Verified -> Closed (or Won't fix / Duplicate with approval).

## Entry template
Copy this block for each defect.
```
### BUG-NNN - <short title>
- Module / Story: <MOD> / <US-...>
- Severity / Priority: <Critical|High|Medium|Low> / <P1|P2|P3>
- Found by / date / sprint:
- Environment (build, OS, browser):
- Steps to reproduce:
  1.
- Expected result:
- Actual result:
- Evidence (screenshot/trace/log path):
- Linked test case / requirement / guardrail: TC-..., FR-..., G-..
- Status / owner:
- Root cause and fix (commit, branch):
- Regression test added (TC id):
- Verified by / date:
```

## Index
| ID | Title | Module | Severity | Priority | Status | Owner | Sprint | Fix commit |
|----|-------|--------|----------|----------|--------|-------|--------|------------|
| BUG-001 | False "Your session has ended" banner on first visit to the login page | Shell UI / TS-006 | Low | P2 | Closed | Developer | S0 | uncommitted |
| BUG-002 | `index.html` cached for 1 hour: after an upgrade users keep the old UI | Shell server / TS-003 | Medium | P1 | Closed | Developer | S0 | uncommitted |
| BUG-003 | `stop-clinic.bat` used `timeout /t`, which resolves to a different program in some shells | Scripts / TS-003 | Low | P3 | Closed | Developer | S0 | uncommitted |
| BUG-004 | Signing in from the /login route lands on "Page not found" | Shell UI / US-AUT-001 | Low | P3 | Fixed (2026-11-15) | Developer | S6 | uncommitted |
| BUG-005 | Module screens open for roles lacking the permission (/users, /appointments/schedules): the shell gates a module by ANY of its nav items | Shell UI / US-AUT-002 | Medium | P2 | Fixed (2026-11-15) | Developer | S6 | uncommitted |
| BUG-006 | Signing a note without a chief complaint shows only "The visit is incomplete"; the actionable field message is dropped | VIS UI / US-VIS-004 | Low | P3 | Fixed (2026-11-15) | Developer | S6 | uncommitted |

## Entries
See the register above (BUG-001 to BUG-006) and the detailed entries below. BUG-004 to BUG-006 were fixed on 2026-11-15 and their tests now pass in the full end-to-end run (210 passed, 1 skipped, FIX-2); a separate human verification step has not been recorded.

## Sprint 0 defect details

### BUG-001 - False "session ended" banner on first visit
- Module / Story: Shell UI / TS-006
- Severity / Priority: Low / P2
- Found by / date / sprint: Developer, 2026-11-14, Sprint 0 (browser check of the built app)
- Environment: Windows 11, built app on http://127.0.0.1:4173, in-app browser
- Steps to reproduce: 1. Open the app with no session. 2. Look at the login page.
- Expected result: Clean login form.
- Actual result: Blue banner "Your session has ended. Please sign in again." although the user never signed in.
- Root cause and fix: the first `/auth/me` probe returns 401 and triggered the global "unauthenticated" handler. The handler now ignores 401s unless the shell was in the authenticated state (`src/app/ui-shell/auth/auth-context.tsx`).
- Regression test added: none automated (UI tests start with TS-007); verified manually in the browser (banner gone). Tracked as KI-19.
- Status: Closed (verified by Developer; independent verification pending).

### BUG-002 - index.html cached for one hour
- Module / Story: Shell server / TS-003
- Severity / Priority: Medium / P1
- Found by / date / sprint: Developer, 2026-11-14, Sprint 0 (browser kept loading an old JavaScript bundle after a rebuild)
- Steps to reproduce: 1. Build and open the app. 2. Rebuild the UI. 3. Reload the page within an hour.
- Expected result: The new bundle loads.
- Actual result: The old `index.html` came from the browser cache and referenced the old bundle (`Cache-Control: public, max-age=3600`).
- Root cause and fix: static serving used a blanket 1-hour max-age. Now `index.html` and the SPA fallback send `no-cache`; only hashed files under `/assets/` are `immutable` for a year (`src/app/server.ts`).
- Regression test added: `src/app/tests/application.test.ts`, "static UI serving (regression BUG-002)".
- Status: Closed (verified by test and in the browser).

### BUG-003 - stop-clinic.bat wait loop
- Module / Story: Scripts / TS-003
- Severity / Priority: Low / P3
- Found by / date / sprint: Developer, 2026-11-14, Sprint 0 (script run from Git Bash)
- Actual result: `timeout /t 1 /nobreak` printed "invalid time interval" because a different `timeout` program was first on PATH; the app still stopped.
- Root cause and fix: replaced with `ping -n 2 127.0.0.1 >nul` (works in every shell). Re-run: "Stopping... Stopped." with no errors.
- Regression test added: none (manual script run). Status: Closed.

## Defects found by the Playwright E2E run (E2E-1, 2026-11-14)

### BUG-004 - Signing in from the /login route lands on "Page not found"
- Module / Story: Shell UI (auth-context / module-host) / US-AUT-001
- Severity / Priority: Low / P3
- Found by / date / sprint: Tester, 2026-11-14, E2E-1
- Environment: built app (dist/), Chromium (Playwright), isolated temp DATA_DIR, http://127.0.0.1:4191
- Steps to reproduce: 1. Open http://127.0.0.1:<port>/login while signed out (the page list in data.json names /login as the login page). 2. Sign in as admin / Admin@123456.
- Expected result: The role home (dashboard) opens.
- Actual result: The authenticated shell renders at /login; no route matches, so the main area shows "Page not found - That page does not exist." (URL stays /login). Signing in from / works.
- Evidence: bugs/evidence/BUG-004-login-route-page-not-found.png
- Linked test case / requirement: TC-AUT-001, FR-AUT-001; test `auth.spec.ts` "BUG-004 ..." (test.fixme)
- Status / owner: Fixed 2026-11-15 / Developer (verification by Tester pending)
- Fix: `modules/module-host.tsx` has a `/login` route that redirects to `/` (role home) once authenticated.
- Evidence: Playwright `auth.spec.ts` "BUG-004 signing in from the explicit /login route lands on a working home page" (`test.fixme` removed) passes in `npm run test:ui` (see planning/module-reports/FIX-1.md).

### BUG-005 - Module screens open for roles that lack the permission
- Module / Story: Shell UI (`modules/module-host.tsx` ModuleScreen) / US-AUT-002
- Severity / Priority: Medium / P2
- Found by / date / sprint: Tester, 2026-11-14, E2E-1
- Steps to reproduce: 1. Sign in as Doctor (or any non-admin role). 2. Open /users by URL. (Also: Receptionist/Nurse/Doctor open /appointments/schedules.)
- Expected result: "Access restricted" (as for /billing, /audit, /settings ...).
- Actual result: The admin screen is rendered ("Users" heading, "Add user" and "Emergency access review" links, filters) with an error alert "You do not have permission to perform this action" from the API; the route is allowed because the module has another nav item every role holds ("My account", auth.changeOwnPassword; for APT: appointments.read). The server still answers 403, so no data is exposed, but the UI gate (FR-AUT-002 "deny by default") is incomplete.
- Evidence: bugs/evidence/BUG-005-doctor-users-page.png, bugs/evidence/BUG-005-receptionist-schedules-page.png
- Linked test case / requirement: TC-AUT-008, TC-AUT-014, FR-AUT-002; tests `rbac.spec.ts` (/users, /users/new, /appointments/schedules rows) and `users.spec.ts` TC-AUT-014 (test.fixme)
- Status / owner: Fixed 2026-11-15 / Developer (verification by Tester pending)
- Fix: new `modules/route-access.ts` (`ResolveRoutePermission` / `CanOpenRoute`): `ModuleScreen` gates the current URL by the permission of the most specific nav item that contains it (deny by default when no item matches), not by any item of the module. Unit tests `src/app/tests/route-access.test.ts` (3 tests).
- Evidence: the 9 `test.fixme` rows of `rbac.spec.ts` (TC-AUT-008, /users, /users/new, /appointments/schedules) and `users.spec.ts` TC-AUT-014 now run and pass (`npm run test:ui`, FIX-1.md); the `knownDefects` list in data.json was removed. The API still answers 403 (defence in depth unchanged).

### BUG-006 - Sign-note error hides the missing field
- Module / Story: VIS UI (note-card.tsx ToMessage) / US-VIS-004
- Severity / Priority: Low / P3
- Found by / date / sprint: Tester, 2026-11-14, E2E-1
- Steps to reproduce: 1. Doctor opens a visit without chief complaint. 2. Notes tab: save a draft, click "Sign note", confirm "Sign and lock".
- Expected result: A message naming the problem ("Chief complaint is required before a note can be signed.").
- Actual result: Only "The visit is incomplete" is shown; the API's fieldErrors.chiefComplaint text is dropped, so the doctor does not know what to fix.
- Evidence: Playwright error context of the run (alert text "The visit is incomplete"); test `visits.spec.ts` "BUG-006 ..." (test.fixme); API body observed: fieldErrors.chiefComplaint.
- Linked test case / requirement: TC-VIS-011, FR-VIS-004
- Status / owner: Fixed 2026-11-15 / Developer (verification by Tester pending)
- Fix: `visits/ui/form-errors.ts` `ToMessage` appends the server's field messages to the summary ("The visit is incomplete: Chief complaint is required before a note can be signed."). The texts are fixed server strings (field names/rules, never record values), so no PHI reaches the message.
- Evidence: unit test `src/modules/visits/tests/form-errors.test.ts` (2 tests); Playwright `visits.spec.ts` "BUG-006 the sign-note error names the missing chief complaint" (`test.fixme` removed) passes.

### BUG-007 - Required "Phone *" gives no inline error (not announced, not linked) when left empty
- Module / Story: PAT UI (patient-form.tsx, register form) / US-PAT-001, accessibility TC-ACC-004
- Severity / Priority: Medium / P2
- Found by / date / sprint: Tester, 2026-12-04, E2E-2
- Steps to reproduce: 1. Sign in as Receptionist. 2. Open /patients/new. 3. Click "Register patient" with every field empty.
- Expected result: First name, Last name, Date of birth AND Phone each show an inline error (role alert), the input has aria-invalid="true" and aria-describedby pointing at the message.
- Actual result: First name, Last name and Date of birth are flagged; the Phone input (label "Phone *") has no aria-invalid and no error message, so a screen-reader user and a sighted user get no hint that it is required.
- Evidence: Playwright `ux-accessibility.spec.ts` TC-ACC-004 (phone variant, `test.fixme('BUG-007')`); error context shows no alert next to "Phone *" (3 alerts only).
- Linked test case / requirement: TC-ACC-004, TC-PAT-002, FR-PAT-001
- Status / owner: Open / Developer

### BUG-008 - Local deployment guide names npm scripts that do not exist
- Module / Story: docs/local-deployment-guide.md section 3 / TS-003 (deployment)
- Severity / Priority: Low / P3
- Found by / date / sprint: Tester, 2026-12-04, E2E-2
- Steps to reproduce: 1. Follow "Manual equivalent" in section 3: `npm run db:migrate`, `npm run db:seed`.
- Expected result: The commands run (guide says "Follow guide ... all steps pass", TC-DEP-004).
- Actual result: npm reports "Missing script". package.json defines `migrate` and `seed`. In addition `scripts\backup-clinic.bat` (section 9, guide and backup guide) does not exist (guide marks it PLANNED), so TC-DEP-003 cannot run.
- Evidence: `src/app/tests/tooling-checks.test.ts` "TC-DEP-004 BUG-008 ..." (written with `it.fails`).
- Linked test case / requirement: TC-DEP-004, TC-DEP-003
- Status / owner: Open / Developer (docs fix) 
