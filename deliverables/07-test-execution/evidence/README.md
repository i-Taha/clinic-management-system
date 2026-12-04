# Evidence for Deliverable 7

Small source reports copied unchanged on 2026-12-04 (E2E-2, FIX-3 and PERF-2 added in the final refresh). Originals stay the source of truth.

| File | Original path | What it proves |
|------|---------------|----------------|
| `E2E-1.md` | `CLINIC\planning\module-reports\E2E-1.md` | Playwright suite delivery, two identical runs (199 passed / 12 skipped), defects BUG-004..006, what is not covered |
| `FIX-1.md` | `CLINIC\planning\module-reports\FIX-1.md` | Bug fixes, `test.fixme` removal, Vitest 97 files / 1198 tests, E2E 210 passed / 1 skipped, single-user timings before and after PERF fixes (history) |
| `FIX-2.md` | `CLINIC\planning\module-reports\FIX-2.md` | Review remediation, Vitest 98 files / 1209 tests, E2E 210 passed / 1 skipped (5.9 min), lint and dependency gates |
| `E2E-2.md` | `CLINIC\planning\module-reports\E2E-2.md` | Closing the automation gaps: 303 cases, 246 E2E tests, BUG-007 and BUG-008 found, what remains and why |
| `FIX-3.md` | `CLINIC\planning\module-reports\FIX-3.md` | BUG-007 and BUG-008 fixed, TC-APT-022 wording, Vitest 103 files / 1248 tests |
| `PERF-2.md` | `CLINIC\planning\module-reports\PERF-2.md` | Performance re-measurement at 25 users after the fixes, before/after table, caveats |
| `INTEGRATION-1.md` | `CLINIC\planning\module-reports\INTEGRATION-1.md` | Earlier Vitest result (94 files / 1184 tests) |
| `PERF-1.md` | `CLINIC\planning\module-reports\PERF-1.md` | Performance environment, budgets table, breaking point, run quality caveats, NBomber licence |
| `perf-reports-index-summary.md` | `CLINIC\testing\performance\reports\summary.md` | Which report folders are valid results and which are evidence only |

## Large artifacts NOT copied (paths only)

- `CLINIC\testing\performance\reports\*` (25 folders; each has `results.jtl`, `summary.md/json`, `process-samples.csv`, `html\index.html`, the JMeter dashboard)
- `CLINIC\testing\automation\playwright-report\index.html` (Playwright HTML report) and `CLINIC\testing\automation\test-results\`
- `CLINIC\jmeter.log`
