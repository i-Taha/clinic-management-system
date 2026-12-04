# How to reproduce the runs

Run from a normal PowerShell or Git Bash prompt. The Vitest command was executed for the 2026-12-04 refresh; the others were not re-run for it.

## Clinic (CLINIC = `C:\dev_projects\Applied Software Testing\clinic-management-system`)

Prerequisites: Node 24, `npm install` done, Playwright Chromium installed (`npx playwright install chromium`).

| Purpose | Command | Notes |
|---------|---------|-------|
| Unit and API tests (Vitest) | `npm test` | runs `vitest run`; expect 103 files, 1,253 tests (2026-12-04) |
| Coverage (optional) | `npm run test:coverage` | `vitest run --coverage` |
| Static gates | `npx tsc --noEmit -p .`, `npm run lint`, `npm run deps:check` | |
| Build (needed before E2E) | `npm run build` | E2E runs against `dist/` |
| E2E UI (Playwright) | `npm run test:ui` | `playwright test --config testing/automation/playwright.config.ts`; migrates and seeds a temp DATA_DIR, starts the app on port 4191; 246 tests, about 5 to 7 min; writes `testing/automation/test-results/junit.xml` |
| E2E report | `npm run test:ui:report` | opens `testing/automation/playwright-report` |
| Vitest with per-test JSON | `npx vitest run --reporter=json --outputFile=planning/demo-showcase/vitest-results.json` | input of the result updater; about 70 to 90 s; run nothing else at the same time |
| Write last results into the case files | `node deliverables/03-traceability/tools/update-results.mjs` | reads junit.xml and the vitest JSON |
| Regenerate RTM and checks | `npm run deliverables:traceability` | update-results, then build-rtm (`--check` exits 1 if not clean) |
| Regenerate the dashboard | `npm run deliverables:dashboard` | `deliverables/09-quality-dashboard/tools/build-dashboard-data.mjs`, then `build-dashboard.mjs` |
| One E2E spec | `npx playwright test --config testing/automation/playwright.config.ts tests/billing.spec.ts` | |

Performance (JMeter 5.6.x, JDK 17, .NET SDK; see `testing\performance\README.md` for installation). The runner starts its own app instance on port 4190:

```powershell
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action Prepare
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action ColdStart
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action JMeterSmoke
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action JMeterLoad
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action JMeterSpike
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action JMeterStress
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action JMeterSoak -SoakMinutes 30
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action NBomber
powershell -ExecutionPolicy Bypass -File testing\performance\run-load-tests.ps1 -Action Cleanup
```

Run nothing else heavy during a load test (one machine shared by app, tool and sampler). The 30-minute soak (`-SoakMinutes 30`) has not been run yet (PERF-07).

PERF-2 used `-Action Prepare`, `-Action ColdStart`, `-Action JMeterLoad -LoadSeconds 180` and the new `-Only` parameter (for example `-Only pf03,mixed`) to rerun single profiles. The 30-minute soak (`-SoakMinutes 30`) has still not been run (PERF-07).
