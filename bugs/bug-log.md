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

## Entries
(none yet)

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
