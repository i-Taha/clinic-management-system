# PERF-2: re-measurement after FIX-1 (paging, patient search, overload guard, outstanding paging, showcase role)

Date: 2026-12-04 (19:00 to 19:45). Tester: Performance Tester agent. Scope: `testing/performance/`; no change to src/, database/, specs/, dist/. Raw results: `testing/performance/reports/` (git-ignored): `coldstart-20261204-190321`, `jmeter-load25-pf0{1,2,4,5,7}-20261204-190614`, `jmeter-load25-pf03-20261204-193322`, `jmeter-mixed25-pf06-20261204-193322` (valid mixed run). `jmeter-load25-pf03-20261204-190614` and `jmeter-mixed25-pf06-20261204-190614` are kept as evidence only (test data defect, see caveats).

## Method and machine state
* Same machine as PERF-1 (i5-1035G1, 7.8 GB RAM, Windows 11), `dist/` built after FIX-1 (contains `SERVER_BUSY`). Own instance on port 4190, temp DATA_DIR (`%TEMP%\clinic-perf`), `RATE_LIMIT_ENABLED=false`, `NODE_ENV=production` (real PBKDF2), pristine DB copy per run, separate accounts per virtual user.
* Data via `-Action Prepare` (about 22 s): 10,030 patients, 20,015 appointments, 8,006 visits, 6,002 invoices (11,921 lines, 4,823 payments), 4 doctors. About 20 % of the 50,000-patient target, as in PERF-1.
* Run one at a time, nothing else of mine running (no browser, no other tests). Free RAM: 1,831 MB before cold start, 1,537 MB before the rerun, 1,439 MB after the last run (about 1.5 GB throughout; the app peaked at 420 MB, so no swapping pressure expected). Machine-wide background (Defender, indexing, the Claude desktop app, chrome, VS Code were open) was not controlled.
* `-Action ColdStart` (5 starts) then `-Action JMeterLoad -LoadSeconds 180` (PF-01..05, PF-07 each alone at 25 users, ramp-up 30 s, 180 s each; PERF-1 used 150 s) then the mixed day (360 s; PERF-1 used 300 s). Think time 1 s as before. Stress, spike, soak and NBomber were NOT run (time box).
* Small runner change: new optional `-Only` parameter for `-Action JMeterLoad` (e.g. `-Only pf03,mixed`) to rerun single profiles.

## Before and after (25 users, p95 ms; PERF-1 folders `*-20261115-012804`)
| Metric | PERF-1 | PERF-2 | Budget | Verdict |
|--------|--------|--------|--------|---------|
| Cold start (5 starts) | 0.64 / 1.81 / 2.36 / 1.09 / 9.94 s | 1.23 / 1.07 / 1.06 / 0.57 / 1.06 s (further starts inside runs 0.56 to 1.15 s) | < 5 s | Met (the 9.94 s outlier did not repeat) |
| Idle memory (30 s) | 87 to 89 MB | 80.4 to 81.3 MB | < 250 MB | Met |
| PF-02 surname search | 891 | 52 | < 500 | Met |
| PF-02 MRN search | 733 | 26 | < 500 | Met |
| PF-02 patient detail | 701 | 25 | < 500 | Met |
| PF-07 appointments list (range, status filter) | 8,972 (11.2 % err) | 113 | < 500 | Met |
| PF-07 queue / doctors | 7,149 / 7,878 | 66 / 65 | < 300 | Met |
| PF-07 error rate | 10.61 % | 0.70 % (24 x 503 SERVER_BUSY) | < 1 % | Met |
| PF-03 slots / booking | 36 / 47 | 11 / 11 | < 300 | Met |
| PF-04 invoice create / issue / pay | 24 / 30 / 37 | 9 / 8 / 10 | < 300 | Met |
| PF-01 login | 464 (p50 317) | 318 (p50 199) | < 300 | Missed by 18 ms; PBKDF2 600,000 iterations by design (KI-01). Code unchanged, so the improvement is machine state (the baseline machine was slower), not a fix |
| PF-01 auth/me, logout | 5 / 8 | 3 / 4 | < 300 | Met |
| PF-05 dashboard | 360 | 335 | < 500 | Met |
| PF-05 revenue day / service / doctor | 347 / 403 / 421 | 372 / 407 / 491 | < 500 | Met (doctor barely, 9 ms of margin) |
| PF-05 appointments / patients reports | 308 / 329 | 344 / 370 | < 500 | Met |
| PF-05 outstanding / stock | 305 / 355 | 384 / 392 | < 500 | Met (slightly slower: 6,000 invoices vs 502 in FIX-1 check; paging helps size, not the summary cost) |
| Mixed day 25 users overall | p95 1,295, p50 340, 0 % err | p95 88, p50 8, 0.69 % err | 300 / 500, < 1 % | Met |
| Mixed: search surname / detail | 1,249 / 1,219 | 88 / 72 | < 500 | Met |
| Mixed: front-desk list / queue | 1,980 / 1,059 | 103 / 58 | < 300 | Met |
| Mixed: revenue by doctor, outstanding | 1,914 / 1,214 | 247 / 150 | < 500 | Met |
| Memory peak, working set | PF-05 388, PF-07 483, mixed 366 | PF-05 420, PF-07 267, mixed 342, PF-02 168, PF-03 134 | < 500 MB | Met (PF-05 is the highest at 84 % of the budget) |
| Throughput (mixed) | 14.9 req/s | 20.5 req/s | n/a | Higher because replies are faster (closed loop, same think time) |

### Verdict per budget
* Met: cold start, idle memory, memory under load (25 users), error rate < 1 % (mixed 0.69 %, PF-07 0.70 %), p95 < 500 ms for search, dashboard and every report, p95 < 300 ms for booking, invoicing, reads, front-desk screens and the mixed day.
* Partly met: p95 < 300 ms "typical": every endpoint except login. Login p95 318 ms misses by 18 ms; p50 199 ms. PBKDF2 is the intended security setting and is not changed. Reports are between 335 and 491 ms: inside the 500 ms report budget but not the 300 ms typical one.
* Missed: none at 25 users. Not measured: above 25 users, 30-minute soak, 50,000-patient volume.

## What went wrong in the first pass (honest account)
* First mixed and PF-03 runs (`-190614`) had 27 % 404 on slots/booking. Cause: the data generator also creates slots for the 4th doctor (showcase doctor `c5f3124f...`) who has no doctor schedule, so the slot endpoint answers 404 for that doctor. That is a test-data defect, not an app regression. I removed that doctor from `testing/performance/data/slots.csv` and `doctors.csv` (git-ignored feeders; 29,996 slots remain) and reran PF-03 and the mixed day (`-193322`). The generator itself is not yet fixed (it should only use doctors with a schedule).
* Both of those first runs still show the other profiles' result is unaffected; their non-404 latencies (mixed p95 111 ms) agree with the rerun.
* 503 responses: PF-07 (24) and the mixed rerun (47, all within about 5 s at t = 317 to 322 s; 0.69 %) are the overload guard shedding load during an event-loop stall (lag > 1,500 ms). Max latencies of 1.5 to 2.5 s in those runs match. I did not find the cause of the stall (machine noise, GC or Defender are possible; not profiled). Downstream, 4 invoice issue/payment calls got 400/409 because their predecessor was shed. The guard working as designed is a good sign, but a 25-user workload should not trip it; this needs a repeat on a quieter machine.

## Caveats
* One machine, app, JMeter and sampler share it; background noise not controlled; single run per profile (no repeats, no confidence interval). Differences of tens of percent between runs, such as login 464 to 318 ms, can be machine state alone.
* Data volume is 20 % of target. Run durations 180 s per scenario and 360 s mixed: warm-up included, memory trend slopes (up to 85 MB/min in PF-05) are the initial V8 growth, not a leak assessment.
* FIX-1 and this run both ran against newer data (6,002 invoices vs 502), so reports comparisons with the FIX-1 single-user table are not like for like.
* Spike, stress, soak and NBomber not re-run: PERF-05 (shedding at 100 to 200 users) and the capacity ceiling above 25 users remain unverified. The NBomber licence note in PERF-1 still applies.

## Status of PERF items (details in `bugs/known-issues-and-risks.md`)
PERF-01 Fixed (verified), PERF-02 Fixed (verified), PERF-03 Fixed at 25 users (capacity above untested), PERF-04 Accepted, PERF-05 Fixed functionally (high-load effect unproven), PERF-06 Partly fixed, PERF-07 Open.
