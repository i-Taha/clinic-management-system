# Sprint Backlog: Sprint 0 (Foundation)

Status: READY TO START after Gate 7 approval and the phrase "I approve start of implementation". Owner: Project Manager. Sprint points: 26 (assumed velocity 30-38; S0 is a calibration sprint).

Task estimates are share of the story's points (not hours). Status: To Do.

| Task ID | Story | Task | Owner | Pts | Acceptance check |
|---------|-------|------|-------|-----|------------------|
| T0-01 | TS-001 | Init Git repo, `.gitignore` (node_modules, .env, db, keys, backups, reports), `package.json`, `tsconfig.json` (strict) | Developer | 1 | Repo builds; ignored files verified |
| T0-02 | TS-001 | ESLint config with naming rules: variables camelCase, functions PascalCase, types PascalCase, constants UPPER_SNAKE | Developer | 2 | Test file with `getUser()` function fails lint; `GetUser()` passes |
| T0-03 | TS-001 | Prettier, pre-commit hook (lint, format, secret scan) | Developer | 1 | Bad commit blocked |
| T0-04 | TS-001 | Review of tooling against constitution | Reviewer | 1 | Review report `review-s0-tooling.md` |
| T0-05 | TS-002 | Module manifest schema and module loader with try/catch boundary and degraded state | Developer | 3 | Broken module logged; others served (`TC-ISO-001`) |
| T0-06 | TS-002 | dependency-cruiser rules: no cycles, no deep imports into other modules | Developer | 2 | Violation fixture fails the check |
| T0-07 | TS-003 | Launcher script (`start-clinic.bat` + Node launcher): starts server, waits for health, opens browser, auto-picks free port | Developer | 3 | One double-click starts app (`TC-DEP-001`) |
| T0-08 | TS-003 | `/api/health` endpoint, `stop-clinic.bat`, `127.0.0.1` binding | Developer | 2 | Health returns OK; not reachable from other host interface |
| T0-09 | TS-004 | Synthetic data generator (fictional patients, staff, drugs, services) + seed runner | Developer | 3 | Seeds idempotent; no real-looking PHI |
| T0-10 | TS-005 | CI workflow (install, lint, build, test, `npm audit`, secret scan) | Developer | 3 | Workflow file valid; dry-run documented |
| T0-11 | TS-006 | Design tokens (CSS), layout shell, navigation, toast and skeleton components, motion rules 150-250 ms | Developer / UX | 3 | Shell loads under budget; reduced-motion honored |
| T0-12 | TS-006 | UI module lazy-load and error boundary wiring | Developer | 2 | Failing module shows banner only |
| T0-13 | all | Smoke tests: lint rule test, loader test, health test, startup-time measurement | Tester | 3 | Results logged; cold start measured against < 5 s |
| T0-14 | all | Install guide section for Node, Git, VS Code, Playwright browsers verified step by step | Tester | 1 | `docs/software-requirements.txt` steps executed |
| T0-15 | all | Sprint documentation: update traceability, project-state, sprint report, retrospective | PM | 2 | Files updated; retrospective file created |

Note: task points total 32 against 26 story points because tasks include review, test and documentation work; story points remain the unit of velocity. Velocity counts only accepted stories (26 when all six are accepted).

## Sprint 0 Definition of Done (extra)
Start script works from a clean terminal; health endpoint verified; lint naming rule demonstrated; CI file present; seed data synthetic only; Gate 8 approval recorded.
