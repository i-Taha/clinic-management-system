# Performance reports index (PERF-1 and PERF-2)

## PERF-2 (2026-12-04, after FIX-1; narrative: `planning/module-reports/PERF-2.md`)
| Folder | Profile |
|--------|---------|
| `coldstart-20261204-190321` | 5 cold starts (0.57 to 1.23 s), idle 80 to 81 MB |
| `jmeter-load25-pf0{1,2,4,5,7}-20261204-190614` | each scenario alone at 25 users, 180 s |
| `jmeter-load25-pf03-20261204-193322`, `jmeter-mixed25-pf06-20261204-193322` | PF-03 and mixed day (360 s) rerun after removing the unscheduled doctor from the slot feeder |
| `jmeter-load25-pf03-20261204-190614`, `jmeter-mixed25-pf06-20261204-190614` | evidence only: 27 % 404 from a doctor without a schedule in the feeder |

Headline (p95, 25 users, PERF-1 to PERF-2): surname search 891 to 52 ms, front-desk list 8,972 to 113 ms (errors 10.6 to 0.7 %), mixed day 1,295 to 88 ms, login 464 to 318 ms (PBKDF2), memory peak max 420 MB, idle 81 MB. Not re-run: spike, stress, soak, NBomber.

## PERF-1 (2026-11-14/15)

Narrative, budgets table and findings: `planning/module-reports/PERF-1.md`. Each folder holds `results.jtl` (raw), `summary.md/json` (p50/p95/p99, errors, timeline, memory/CPU), `process-samples.csv` (5 s samples), JMeter `html/` dashboard.

## Use these (quiet machine, second pass)
| Folder | Profile |
|--------|---------|
| `jmeter-smoke-20261114-232911` | 1 user per scenario, 60 s (0 errors) |
| `coldstart-20261114-233619` | 5 cold starts + idle memory (one 9.94 s outlier) |
| `jmeter-load25-pf0{1,2,3,4,5,7}-20261115-012804`, `jmeter-mixed25-pf06-20261115-012804` | each scenario alone at 25 users (150 s), then the mixed day (300 s) |
| `jmeter-soak25-5min-20261115-011959` | control run, mixed 25 users, 5 min, 0 % errors |
| `jmeter-spike100-20261115-015053` | 0 to 100 users in 10 s, hold 60 s |
| `jmeter-stress200-20261115-015227` | 0 to 200 users in 10 min (breaking point) |
| `nbomber-20261115-021017/{ramp,constant25,spike,soak}` | NBomber ramp to 25, constant 25 (+5 login-loop users), spike 5 to 100, 10-minute soak (shorter than the 30 min target) |

## Kept as evidence only (disturbed by concurrent E2E test activity on the same machine)
`*-20261114-233930` (first JMeterLoad), `jmeter-spike100-20261115-000410`, `jmeter-stress200-20261115-000617`, `jmeter-soak25-10min-20261115-001842`, `nbomber-20261115-002941` (includes the NBomber stress run), `nbomber-20261114-233517` (smoke). Do not quote their numbers.
