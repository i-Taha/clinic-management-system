# Sprint 0 Retrospective (Foundation)

Written by: Developer agent (acting for the Project Manager) from real results on 2026-11-14. Status: DRAFT pending independent review and Gate 8 approval.

## 1. Sprint summary
- Sprint 0, simulated dates: single working session, 2026-11-14.
- Goal: repository, tooling, module skeleton with fault isolation, one-click launcher, UI shell and design tokens, synthetic-data hook, CI skeleton. **Met in substance**: the whole kernel builds, passes all automated checks and runs from the real scripts. Two sprint tasks are not complete (see section 5).
- Stories built: TS-001, TS-002, TS-003, TS-004, TS-005, TS-006 (26 points). Not accepted yet: acceptance needs the independent review (T0-04) and the human's Gate 8 decision.
- TS-007 (Playwright base) belongs to Sprint 1 and was not started.

## 2. Planned vs completed
| Measure | Planned | Actual |
|---------|---------|--------|
| Story points | 26 | 26 delivered, 0 accepted (acceptance pending) |
| Stories | 6 | 6 delivered, 0 accepted |
| Velocity (accepted points) | 26 | not countable until acceptance; delivered 26 |
| Carry-over points | 0 | 0 stories; tasks carried: T0-04 (review), T0-14 (part), seed steps (no module data exists yet) |

Task status: T0-01 done · T0-02 done (demonstrated: `getUser` and `bad_name` fail lint, `GetUser` and `goodName` pass) · T0-03 done (hook installed; gitleaks not installed locally so the secret scan step is skipped with a notice) · **T0-04 not done** (needs a separate Reviewer) · T0-05 done · T0-06 done (demonstrated: a cycle and a deep cross-module import both fail `deps:check`) · T0-07 done · T0-08 done (see note) · T0-09 partly (generator and runner done; no seed steps yet because no module tables are populated) · T0-10 done (file present; not executed on GitHub) · T0-11 done · T0-12 done (error boundary and lazy loading built; a crashing UI module was not exercised) · T0-13 done · **T0-14 partly** (Node, npm, Git, .NET already present and working; Java, JMeter, GitHub CLI, Playwright browsers not installed or verified) · T0-15 done.
Note on T0-08: the server binds to `127.0.0.1` only (config refuses any other host) and a Host-header guard rejects foreign hosts (tested); reachability from another machine was not tested over a real network.

## 3. Quality results (all measured)
| Check | Result |
|-------|--------|
| `npm test` (Vitest) | 12 files, **79 tests, 79 passed**, about 4 s |
| Coverage (shared kernel and app, v8) | statements 75%, branches 74%, lines 77%; crypto 87%, http 90%, db 91%; launcher.ts, browser-opener, health-wait and migrate-cli are 0% in unit tests (exercised manually) |
| `npm run typecheck` | 0 errors |
| `npm run lint` | 0 errors, 10 warnings (complexity or length, KI-18) |
| `npm run deps:check` | 0 violations (122 modules, 169 dependencies) |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm run build` | server 1 file (`launcher.cjs`) + UI; about 4 s |
| Clean setup `scripts\setup-clinic.bat` (after deleting `node_modules`, `dist`, `data`) | success, 73 s, DB created with 10 module migrations |
| Start through `scripts\start-clinic.bat` | healthy, all 10 modules `ok`; launcher reports start in 117-225 ms; health answered about 0.9 s after the shell command |
| Single-instance guard | second start printed "already running" and exited |
| Stop through `scripts\stop-clinic.bat` | clean stop in about 0.3 s, lock and runtime files removed |
| Idle memory | 55 MB working set, 67 MB private (budget 250 MB) |
| UI bundle | 277 KB JS (88 KB gzip) + 10 KB CSS (2.6 KB gzip) (budget 300 KB gzip) |
| PBKDF2-HMAC-SHA256, 600,000 iterations | 188 ms per hash on this machine |
| Browser check | login page renders correctly, no console errors except the expected 401 of the anonymous session probe |

Defects: opened 3, fixed 3, open critical/high 0 (BUG-001 Low, BUG-002 Medium, BUG-003 Low; see `bugs/bug-log.md`).
Security and compliance: no independent security review yet. Design points implemented: loopback-only binding, Host guard, CSP without inline scripts or styles, CSRF double submission, deny-by-default authorization with denial auditing hook, PBKDF2 hasher refusing weak iterations outside tests, AES-256-GCM field cipher with AAD, redacting logger, fail-closed key loading. Known gap: DPAPI key wrapping not implemented (KI-17).
Performance: all measured values are far inside the approved budget; the budget has not yet been tested under load (Sprint 6).

## 4. What went well
- Specifications were detailed enough to implement directly; the schema split into module migrations passed the schema-sync test on the first run.
- Module isolation proven by tests instead of promised: a module that throws on load degrades alone, a failing handler trips a per-module circuit breaker, a disabled module answers 503, core modules cannot be disabled.
- Building the whole server into one file made the one-click start simple and fast.
- Checking the real built app in a browser found two defects that unit tests could not (BUG-001, BUG-002).

## 5. What did not go well
- Independent review (T0-04) was not possible inside the same agent session; it must be done by a separate Reviewer before acceptance.
- Several installs needed by later sprints (Java, JMeter, GitHub CLI) were not done because nothing in Sprint 0 required them.
- The strict "functions PascalCase" rule collided with third-party callable values (Express routers, React setters); the lint rule was narrowed (KI-20) and needs the human's confirmation.
- A few functions exceed the complexity or length limits (KI-18).
- A comment containing a star-slash sequence broke the build once; a heredoc quoting problem cost time. Both are tooling pitfalls, now known.

## 6. Root causes
- BUG-001: the global 401 handler could not tell "never signed in" from "session expired".
- BUG-002: one blanket cache rule for all static files.
- BUG-003: Windows batch script depended on a command whose name exists in several tool sets.
- Reviewer step skipped: only one agent session was available.

## 7. Action items
| # | Action | Owner | Due |
|---|--------|-------|-----|
| 1 | Independent review of Sprint 0 (tooling, kernel, security basics) | Reviewer | before Gate 8 |
| 2 | Confirm the naming-rule interpretation (KI-20) | Human | Gate 8 |
| 3 | Decide DPAPI key wrapping vs file ACL only (KI-17) | Security Expert / Human | Sprint 1 |
| 4 | Refactor the 7 functions behind the 10 lint warnings (KI-18) | Developer | Sprint 1 |
| 5 | Playwright base with POM and `data.json` loader (TS-007) | Tester | Sprint 1 |
| 6 | Install Java, JMeter, GitHub CLI before Sprint 6 / release | Tester / Human | Sprint 5 |

## 8. Process changes
- Always check the built app in a real browser at the end of a sprint, not only automated tests.
- Run `.bat` scripts for real (clean state) as part of Definition of Done for deployment-related stories.

## 9. Backlog adjustments
No story added or removed. Sprint 1 content is unchanged (security core). Re-sequencing proposed earlier (CHG-001, PHI encryption moved to Sprint 1) is still waiting for the human's Gate 7 decision; the field-encryption helper (`FieldCipher`, `KeyProvider`, `BlindIndex`) already exists, which de-risks that move. Velocity cannot be updated until Sprint 0 is accepted. Risk register: RISK for better-sqlite3 on Windows reduced (prebuilt binary worked); add risk "single-agent review gap".

## 10. Project Manager addendum (2026-11-15, written after the later work was done)
Honest lessons added by the Project Manager; the sections above are the Developer's original text.
- **Estimate overrun.** Sprint 0 took about 85 minutes against an estimate of 15 to 25 minutes (figure supplied by the project owner; it is not recorded in the repo files). Story points were never converted to time and the plan assumed one-week sprints, so the overrun was not used to re-plan: the later modules were built in one burst anyway. Sprint 0 stayed at about 3.4 to 5.7 times its time estimate.
- **Independent review never happened.** T0-04 was skipped in Sprint 0 and still has no report today; later sprints repeated the same gap (RISK-17).
- **Actions status today.** #1 open (no review). #2 open (KI-20 unconfirmed). #3 open (KI-17 DPAPI not implemented). #4 not evidenced (FIX-1 reports 83 lint warnings, 0 errors, so KI-18 style warnings are still present). #5 done (TS-007, then E2E-1 with 211 tests). #6 partly: JDK 17.0.21, JMeter 5.6.3 and .NET 10 were used by PERF-1 on the dev machine; GitHub CLI not verified.
- **KI-19** (no UI tests) was closed in substance by E2E-1; the Sprint 0 process change "check the built app in a real browser" was not applied to Sprints 1 to 6 until E2E-1.
- Gate 8 for Sprint 0: not approved.
