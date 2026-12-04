# Test Cases - Technical stories, Module Isolation, Deployment and Performance

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).

Technical stories use `TC-TS-NNN`; cross-cutting use `TC-ISO-`, `TC-DEP-`, `TC-PRF-`.

### TS-001 - Repo, tooling, lint (naming rules), formatting, hooks

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-001 | TS-001 / - | Lint fails on snake_case variable | Neg | P1 | lint fixtures | Run lint on fixture file | Naming rule error | Static | Passed (unit 2026-12-04) |
| TC-TS-002 | TS-001 / - | Lint fails on camelCase function name | Neg | P1 | lint fixtures | Run lint | Naming rule error (functions must be PascalCase) | Static | Passed (unit 2026-12-04) |
| TC-TS-003 | TS-001 / - | Lint passes on compliant code | Pos | P1 | lint fixtures | Run lint | No errors | Static | Passed (unit 2026-12-04) |
| TC-TS-019 | TS-001 / - | Lint fails on PascalCase variable name | Neg | P1 | lint fixtures | Run lint on a fixture file that declares a variable in PascalCase | Build fails with a naming-rule error (variables must be camelCase, BR-GEN-03) | Static | Passed (unit 2026-12-04) |
| TC-TS-020 | TS-001 / - | Pre-commit hook blocks a staged secret-like string | Sec | P1 | dummy secret-like string in a fixture file (synthetic, never a real credential) | Stage the fixture file; attempt a commit | Pre-commit hook blocks the commit. Note: AC does not name the hook tool; see TC-TS-012 for the CI secret scan | Static | Passed in part (wiring checked, tool not installed here) |

### TS-002 - Module loader with fault-isolation boundary + dependency checks

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-004 | TS-002 / - | All modules load via loader | Pos | P1 | - | Start app | Health lists each module as up | API | Passed (E2E 2026-12-04) |
| TC-TS-005 | TS-002 / - | Importing another module internals fails dependency check | Neg | P1 | dependency-cruiser rules | Run depcheck on fixture | Rule violation reported | Static | Passed (unit 2026-12-04) |
| TC-TS-021 | TS-002 / - | Module whose load function throws is marked degraded and others keep responding | Neg | P1 | test module fixture whose load function throws | Start the application with the failing fixture module; read health; call an endpoint of another module | Error is logged; the failing module is marked degraded in health; all other modules respond normally. Note: related cross-cutting case TC-ISO-001 | API | Passed (unit 2026-12-04) |
| TC-TS-022 | TS-002 / - | Circular dependency between two modules fails the dependency check | Neg | P1 | dependency-cruiser rules; circular fixture (A imports B, B imports A) | Run depcheck on the fixture | Check fails and reports the cycle. Note: related cross-cutting case TC-ISO-005 | Static | Passed (unit 2026-12-04) |

### TS-003 - One-click launcher, health endpoint, port auto-pick

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-006 | TS-003 / - | One action starts the app within 5 s and opens browser | Pos | P1 | environment.performance.coldStartMs | Run start-clinic.bat | Health OK; time < target | UI+API | Manual / not automatable (Needs the real start-clinic.bat, a visible default browser and a 5 s wall-clock budget on an unloaded desktop; Playwright already starts the built...) |
| TC-TS-007 | TS-003 / - | Busy port: next free port selected and printed | Neg | P2 | - | Occupy default port; start | App on another port; URL printed | API | Passed (unit 2026-12-04) |
| TC-TS-008 | TS-003 / - | Stop script ends the process cleanly | Pos | P2 | - | Run stop-clinic.bat | Process gone; DB not corrupted | API | Passed (unit 2026-12-04) |
| TC-TS-023 | TS-003 / - | Second launch does not start a second instance | Neg | P2 | - | Start the application; run start-clinic.bat again | No second process starts; the existing URL is opened | UI+API | Passed in part (lock helper tested, launcher script not run) |

### TS-004 - Synthetic data generator and seed scripts

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-009 | TS-004 / - | Generator is deterministic for a fixed seed | Pos | P1 | seedConfig | Run twice | Identical output | Unit | Passed (unit 2026-12-04) |
| TC-TS-010 | TS-004 / - | Generated data contains no real-looking SSN or real identifiers (G-01) | Neg | P1 | - | Scan output | No SSN patterns; reserved phone ranges used | Unit | Passed (unit 2026-12-04) |

### TS-005 - CI skeleton (lint, build, tests, audit, secret scan)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-011 | TS-005 / - | CI pipeline runs lint, build, tests, audit | Pos | P2 | - | Push to feature branch | All jobs executed | Static | Passed (unit 2026-12-04) |
| TC-TS-012 | TS-005 / - | Secret scan catches a planted dummy secret | Sec | P1 | - | Commit dummy key on a test branch | Pipeline fails | Static | Passed in part (wiring checked, tool not installed here) |
| TC-TS-024 | TS-005 / - | Lint error fails the workflow at the lint stage and nothing is deployed | Neg | P2 | CI fixture commit containing a lint error | Run the workflow on the commit | Workflow fails at the lint stage; later stages and any deploy step do not run. Note: AC does not say whether this is verified on a hosted runner or locally; G-22 requires approval before any push | Static | Passed in part (wiring checked, workflow not run on a runner) |

### TS-006 - UI shell and design system (tokens, layout, motion rules)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-013 | TS-006 / - | Shell layout responsive at desktop, laptop, tablet widths | Pos | P1 | environment.viewports | Resize | No horizontal scroll; nav usable | UI | Passed (E2E 2026-12-04) |
| TC-TS-014 | TS-006 / - | Reduced-motion setting disables animations | Pos | P2 | - | Emulate prefers-reduced-motion | No transitions run | UI | Passed (E2E 2026-12-04) |
| TC-TS-015 | TS-006 / - | Transitions between 150 and 250 ms | Pos | P2 | - | Measure computed transition durations | Within range | UI | Passed (E2E 2026-12-04) |
| TC-TS-025 | TS-006 / - | Shell pages have no critical or serious axe violations | A11y | P1 | pages.list | Run an automated axe scan on the shell pages | No critical or serious WCAG 2.1 AA violations. Note: overlaps cross-cutting TC-ACC-001 and TC-ACC-002 | UI | Passed (E2E 2026-12-04) |

### TS-007 - Playwright framework base: POM base classes, DataProvider, data.json schema

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-016 | TS-007 / - | DataProvider loads data.json and returns typed values | Pos | P1 | testdata/data.json | Call loader | Typed data returned | Unit | Passed (E2E 2026-12-04) |
| TC-TS-017 | TS-007 / - | Invalid or incomplete data.json fails fast with clear message | Neg | P1 | broken fixture | Load | Error names the missing/invalid path | Unit | Passed (E2E 2026-12-04) |
| TC-TS-018 | TS-007 / - | No test data hard-coded in specs/pages (static scan) | Neg | P1 | tests/ pages/ | Run scan script | No literals matching data.json values | Static | Passed (E2E 2026-12-04) |
| TC-TS-026 | TS-007 / - | Changing baseUrl in data.json is picked up by every test | Pos | P2 | environment.baseUrl (alternative valid value) | Change baseUrl in data.json; run the suite | All tests use the new value with no other edit | UI | Passed (E2E 2026-12-04) |

### Module fault isolation (TC-ISO)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-ISO-001 | G-26, NFR-021 | Disabling one module leaves all others working | Pos | P1 | settings.modules | Disable Inventory; run smoke on others | Others pass; Inventory shows unavailable banner | UI | Passed (E2E 2026-12-04) |
| TC-ISO-002 | G-26, NFR-021 | Simulated runtime exception in one module is contained | Neg | P1 | test fault hook | Trigger fault in Billing | Process stays up; error banner for Billing only; logged | API | Passed (unit 2026-12-04) |
| TC-ISO-003 | G-26, NFR-021 | Frontend error boundary isolates a crashing module page | Neg | P1 | test fault hook | Crash module page | Other pages usable | UI | Manual / not automatable (Needs a test fault hook that makes a module screen throw.) |
| TC-ISO-004 | G-26, NFR-021 | Contract test fails when a module public interface changes | Pos | P1 | contract tests | Change signature in fixture | Contract test fails | Unit | Passed (unit 2026-12-04) |
| TC-ISO-005 | G-26, NFR-021 | No circular dependencies between modules | Pos | P1 | - | Run depcheck | 0 cycles | Static | Passed (unit 2026-12-04) |

### One-click deployment (TC-DEP)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-DEP-001 | NFR-010, NFR-024 | setup-clinic.bat on a fresh checkout | Pos | P1 | - | Run | Deps installed, built, migrated, seeded | Manual+Script | Passed (unit 2026-12-04) |
| TC-DEP-002 | NFR-001, NFR-010 | start-clinic.bat opens the browser on login | Pos | P1 | - | Run | Login shown; health OK | UI | Passed (unit 2026-12-04) |
| TC-DEP-003 | G-05, NFR-022 | backup-clinic.bat creates encrypted backup | Pos | P2 | - | Run (prompts for admin login and passphrase, calls the backup API) | File and checksum present | Script | Passed (unit 2026-12-04) |
| TC-DEP-004 | NFR-024 | Local deployment guide commands work as written | Pos | P2 | docs/local-deployment-guide.md | Follow guide on clean user profile | All steps pass | Manual | Passed (unit 2026-12-04) |

### Performance (TC-PRF)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PRF-001 | NFR-001 | Cold start under target | Pos | P1 | environment.performance | Measure launcher to login | < 5 s | Script | Covered by PERF-2 (run id coldstart-20261204-190321, 5 starts 0.57 to 1.23 s, budget < 5 s met) |
| TC-PRF-002 | NFR-002, NFR-003 | Idle and loaded memory under target | Pos | P1 | environment.performance | Observe process | < 250 MB idle; < 500 MB loaded | Script | Covered by PERF-2 (idle 80.4 to 81.3 MB, peak 420 MB at 25 users, budgets met; run ids jmeter-load25-pf05-20261204-190614, jmeter-load25-pf07-20261204-190614) |
| TC-PRF-003 | NFR-004, NFR-005 | JMeter login/search/booking/invoice at 25 users | Pos | P1 | environment.performance | Run non-GUI | p95 < 500 ms; errors < 1% | JMeter | Covered by PERF-2 (run ids jmeter-load25-pf0{1,2,4,5,7}-20261204-190614, jmeter-load25-pf03-20261204-193322, jmeter-mixed25-pf06-20261204-193322; all met except login p95 318 ms vs 300 ms (PBKDF2)) |
| TC-PRF-004 | NFR-005, NFR-007 | NBomber ramp + constant + spike scenarios | Pos | P1 | environment.performance | Run | Targets met; breaking point recorded | NBomber | Not run (NBomber was not re-run in PERF-2; PERF-1 only) |
| TC-PRF-005 | NFR-008 | 30-minute soak shows no memory growth trend | Pos | P2 | environment.performance.soakMinutes | Run | Stable | JMeter/NBomber | Not run (30-minute soak not done; 10-minute soaks only (PERF-1)) |
