# Test Cases - Technical stories, Module Isolation, Deployment and Performance

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).

Technical stories use `TC-TS-NNN`; cross-cutting use `TC-ISO-`, `TC-DEP-`, `TC-PRF-`.

### TS-001 - Repo, tooling, lint (naming rules), formatting, hooks

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-001 | TS-001 / - | Lint fails on snake_case variable | Neg | P1 | lint fixtures | Run lint on fixture file | Naming rule error | Static | Not run |
| TC-TS-002 | TS-001 / - | Lint fails on camelCase function name | Neg | P1 | lint fixtures | Run lint | Naming rule error (functions must be PascalCase) | Static | Not run |
| TC-TS-003 | TS-001 / - | Lint passes on compliant code | Pos | P1 | lint fixtures | Run lint | No errors | Static | Not run |

### TS-002 - Module loader with fault-isolation boundary + dependency checks

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-004 | TS-002 / - | All modules load via loader | Pos | P1 | - | Start app | Health lists each module as up | API | Not run |
| TC-TS-005 | TS-002 / - | Importing another module internals fails dependency check | Neg | P1 | dependency-cruiser rules | Run depcheck on fixture | Rule violation reported | Static | Not run |

### TS-003 - One-click launcher, health endpoint, port auto-pick

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-006 | TS-003 / - | One action starts the app within 5 s and opens browser | Pos | P1 | environment.performance.coldStartMs | Run start-clinic.bat | Health OK; time < target | UI+API | Not run |
| TC-TS-007 | TS-003 / - | Busy port: next free port selected and printed | Neg | P2 | - | Occupy default port; start | App on another port; URL printed | API | Not run |
| TC-TS-008 | TS-003 / - | Stop script ends the process cleanly | Pos | P2 | - | Run stop-clinic.bat | Process gone; DB not corrupted | API | Not run |

### TS-004 - Synthetic data generator and seed scripts

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-009 | TS-004 / - | Generator is deterministic for a fixed seed | Pos | P1 | seedConfig | Run twice | Identical output | Unit | Not run |
| TC-TS-010 | TS-004 / - | Generated data contains no real-looking SSN or real identifiers (G-01) | Neg | P1 | - | Scan output | No SSN patterns; reserved phone ranges used | Unit | Not run |

### TS-005 - CI skeleton (lint, build, tests, audit, secret scan)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-011 | TS-005 / - | CI pipeline runs lint, build, tests, audit | Pos | P2 | - | Push to feature branch | All jobs executed | Static | Not run |
| TC-TS-012 | TS-005 / - | Secret scan catches a planted dummy secret | Sec | P1 | - | Commit dummy key on a test branch | Pipeline fails | Static | Not run |

### TS-006 - UI shell and design system (tokens, layout, motion rules)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-013 | TS-006 / - | Shell layout responsive at desktop, laptop, tablet widths | Pos | P1 | environment.viewports | Resize | No horizontal scroll; nav usable | UI | Not run |
| TC-TS-014 | TS-006 / - | Reduced-motion setting disables animations | Pos | P2 | - | Emulate prefers-reduced-motion | No transitions run | UI | Not run |
| TC-TS-015 | TS-006 / - | Transitions between 150 and 250 ms | Pos | P2 | - | Measure computed transition durations | Within range | UI | Not run |

### TS-007 - Playwright framework base: POM base classes, DataProvider, data.json schema

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-TS-016 | TS-007 / - | DataProvider loads data.json and returns typed values | Pos | P1 | testdata/data.json | Call loader | Typed data returned | Unit | Not run |
| TC-TS-017 | TS-007 / - | Invalid or incomplete data.json fails fast with clear message | Neg | P1 | broken fixture | Load | Error names the missing/invalid path | Unit | Not run |
| TC-TS-018 | TS-007 / - | No test data hard-coded in specs/pages (static scan) | Neg | P1 | tests/ pages/ | Run scan script | No literals matching data.json values | Static | Not run |

### Module fault isolation (TC-ISO)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-ISO-001 | NFR / TS | Disabling one module leaves all others working | Pos | P1 | settings.modules | Disable Inventory; run smoke on others | Others pass; Inventory shows unavailable banner | UI | Not run |
| TC-ISO-002 | NFR / TS | Simulated runtime exception in one module is contained | Neg | P1 | test fault hook | Trigger fault in Billing | Process stays up; error banner for Billing only; logged | API | Not run |
| TC-ISO-003 | NFR / TS | Frontend error boundary isolates a crashing module page | Neg | P1 | test fault hook | Crash module page | Other pages usable | UI | Not run |
| TC-ISO-004 | NFR / TS | Contract test fails when a module public interface changes | Pos | P1 | contract tests | Change signature in fixture | Contract test fails | Unit | Not run |
| TC-ISO-005 | NFR / TS | No circular dependencies between modules | Pos | P1 | - | Run depcheck | 0 cycles | Static | Not run |

### One-click deployment (TC-DEP)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-DEP-001 | NFR / TS | setup-clinic.bat on a fresh checkout | Pos | P1 | - | Run | Deps installed, built, migrated, seeded | Manual+Script | Not run |
| TC-DEP-002 | NFR / TS | start-clinic.bat opens the browser on login | Pos | P1 | - | Run | Login shown; health OK | UI | Not run |
| TC-DEP-003 | NFR / TS | backup-clinic.bat creates encrypted backup | Pos | P2 | - | Run | File and checksum present | Script | Not run |
| TC-DEP-004 | NFR / TS | Local deployment guide commands work as written | Pos | P2 | docs/local-deployment-guide.md | Follow guide on clean user profile | All steps pass | Manual | Not run |

### Performance (TC-PRF)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-PRF-001 | NFR / TS | Cold start under target | Pos | P1 | environment.performance | Measure launcher to login | < 5 s | Script | Not run |
| TC-PRF-002 | NFR / TS | Idle and loaded memory under target | Pos | P1 | environment.performance | Observe process | < 250 MB idle; < 500 MB loaded | Script | Not run |
| TC-PRF-003 | NFR / TS | JMeter login/search/booking/invoice at 25 users | Pos | P1 | environment.performance | Run non-GUI | p95 < 500 ms; errors < 1% | JMeter | Not run |
| TC-PRF-004 | NFR / TS | NBomber ramp + constant + spike scenarios | Pos | P1 | environment.performance | Run | Targets met; breaking point recorded | NBomber | Not run |
| TC-PRF-005 | NFR / TS | 30-minute soak shows no memory growth trend | Pos | P2 | environment.performance.soakMinutes | Run | Stable | JMeter/NBomber | Not run |
