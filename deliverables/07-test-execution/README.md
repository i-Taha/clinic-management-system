# Deliverable 7: Test Execution

Generated from existing recorded results on 2026-12-04. No test was re-run for this deliverable; every number is copied or derived from a source file named next to it.

| File | Content |
|------|---------|
| `execution-report.md` | Consolidated results: Vitest, Playwright TypeScript E2E with POM, JMeter and NBomber, environments, per-module table, skipped tests, source inconsistencies |
| `how-to-reproduce.md` | Exact commands to repeat each run |
| `evidence/` | Copies of the small source reports; `evidence/README.md` explains each and lists large raw artifacts by path |

Headline (real numbers):

| Suite | Result | Source |
|-------|--------|--------|
| Vitest unit and API | 98 files, 1209 tests, all passed | `planning/module-reports/FIX-2.md` |
| Playwright E2E (TypeScript, POM) | 211 tests: 210 passed, 0 failed, 1 skipped (5.9 min FIX-2 run) | `FIX-2.md`, `FIX-1.md` |
| JMeter and NBomber | Budgets: 2 pass, 4 partly, 1 fail, 1 not run (30-min soak) | `PERF-1.md` |

Inconsistencies found between sources are listed in section 7 of `execution-report.md`.
