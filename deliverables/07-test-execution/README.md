# Deliverable 7: Test Execution

Refreshed on 2026-12-04 from the final-build results. The Vitest run was repeated for this refresh (`planning/demo-showcase/vitest-results.json`); the Playwright and performance results are the existing ones (not re-run). Every number is copied or derived from a source file named next to it.

| File | Content |
|------|---------|
| `execution-report.md` | Consolidated results: Vitest, Playwright E2E per module, PERF-1 to PERF-2 before/after table, 303-case status, skipped tests, environments, source inconsistencies |
| `how-to-reproduce.md` | Exact commands to repeat each run and to regenerate the result cells and the dashboard |
| `evidence/` | Copies of the small source reports (E2E-1, E2E-2, FIX-1, FIX-2, FIX-3, INTEGRATION-1, PERF-1, PERF-2); `evidence/README.md` explains each and lists large raw artifacts by path |

Headline (real numbers):

| Suite | Result | Source |
|-------|--------|--------|
| Vitest unit and API | 103 files, 1,253 tests, all passed | `planning/demo-showcase/vitest-results.json` |
| Playwright E2E (TypeScript, POM) | 246 tests: 245 passed, 0 failed, 1 skipped (TC-APT-016, conditional), 4.7 min | `testing/automation/test-results/junit.xml`, `planning/demo-showcase/verify-e2e3.txt` |
| JMeter at 25 users (PERF-2) | all budgets met except login p95 318 ms vs 300 ms (PBKDF2 by design); not measured: above 25 users, 30-minute soak, 50,000-patient volume | `planning/module-reports/PERF-2.md` |
| Test cases (303) | 286 Passed, 8 Passed in part, 4 Covered by PERF-2, 3 Manual, 2 Not run, 0 Failed. Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part. | `deliverables/03-traceability/last-results-summary.json` |

Inconsistencies found between sources are listed in section 7 of `execution-report.md`.
