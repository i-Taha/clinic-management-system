# PERF-1: first performance, load and stress pass (JMeter + NBomber)

Date: 2026-11-14/15. Tester: Performance Tester agent. Scope: `testing/performance/` (plans, data generator, runner, reports). No change to src/, database/, specs/, docs/, dist/ or root package.json. Full run details: `testing/performance/reports/summary.md`; how to repeat: `testing/performance/README.md`.

## Setup actually used
* Machine: Intel Core i5-1035G1 (4 cores / 8 threads, 1.0 GHz base), 7.8 GB RAM, Windows 11 Home, Node v24.14, JDK 17.0.21, JMeter 5.6.3, .NET SDK 10.0.101. App, load tool and sampler share this machine.
* Own isolated instance: `node dist/server/launcher.cjs --no-open`, port 4190, temp DATA_DIR (deleted at the end), `NODE_ENV=production` (real PBKDF2 600,000 iterations), every run starts from a pristine copy of the prepared DB.
* Rate limits: production defaults (login 5/min, API 300/min per IP) would block any load test from one IP. Only the supported switch `RATE_LIMIT_ENABLED=false` (src/shared/config) was set, as a process environment variable on the test instance. No other config was changed.
* Data (real migrations, app's own repositories, so encryption and blind indexes are genuine): **10,030 patients, 20,015 appointments, 8,006 visits, 6,002 invoices (12,015 lines, 4,796 payments)**, 3 doctors, ~350 load-test user accounts, 40,000 future booking slots. This is about 20 % of the 50,000-patient / 500,000-line target; the large-volume target was NOT tested.
* Each virtual user has its own account: the server keeps at most 3 sessions per user (KI-21), so sharing the 6 demo accounts gives 401s (seen in the first smoke run).

## Results against budgets (clean runs; see "Run quality" below)
| Budget | Result | Verdict |
|--------|--------|---------|
| Cold start < 5 s | 5 starts: 0.64, 1.81, 2.36, 1.09, **9.94 s** (outlier, machine shared); 32 further starts at the beginning of test runs: 0.55 to 4.69 s (all under 5 s, median about 1.1 s) | Mostly pass, one outlier fail, needs a repeat on a quiet machine |
| Idle memory < 250 MB | 87 to 89 MB working set after 30 s idle (empty cache, 10k-patient DB) | Pass |
| Memory under load < 500 MB (25 users) | Working-set peak: PF-05 reports 388 MB, mixed 366 MB, NBomber constant 25: 439 MB, spike 100: 455 to 477 MB, PF-07 483 MB (private bytes 532 MB). Stress 200 users: 562 MB (private 606 MB) | Pass at 25 users (PF-07 close to the limit), fail at 200 users |
| Error rate < 1 % | 0 % in PF-01..05 and in the mixed 25-user runs; PF-07 10.6 %; spike 100 users 7.4 % (JMeter) / 2.3 % (NBomber); stress 200 users 9.9 % | Pass at 25 users except PF-07; fail beyond ~85 users |
| p95 < 300 ms typical | PF-03 booking 36 / 47 ms; PF-04 invoice create/issue/pay 24 / 30 / 37 ms; PF-01 auth/me 5 ms; login 464 ms (PBKDF2 by design) | Pass except login |
| p95 < 500 ms search / dashboard / report at 25 users | Reports (PF-05): dashboard 360, revenue day/service/doctor 347/403/421, appointments 308, patients 329, outstanding 305, stock 355 ms = pass. **Patient search (PF-02): 891 ms surname, 733 ms MRN, 701 ms detail = FAIL.** Front-desk appointment list (PF-07): p95 about 8 s = FAIL | Partly fail |
| Mixed realistic day, 25 users (PF-06) | JMeter 5 min: p95 1,295 ms, p50 340 ms, 0 % errors. Control run (5 min, quiet machine): p95 1,109 ms, p50 124 ms, 0 %. NBomber ramp to 25: p95 2.6 s, p50 305 ms, 0 % | **Fail** vs 300/500 ms; usable but slow |
| Soak 30 min | **Not run.** 10-minute soaks only (labelled shorter than target): NBomber 25 users 10 min: 0.03 % errors, memory plateau 340 to 390 MB after the first minute, no upward trend (+6.9 MB/min is the initial warm-up, 2nd half avg 366 vs 1st half 337 MB). JMeter 10-min soak was disturbed (see below) | Inconclusive for 30 min |

## Breaking point (JMeter stress, mixed day, 0 to 200 users over 10 min, think time 0.5 s)
* Throughput saturates at about 20 to 25 requests/s (one Node thread).
* p95 passes 2 s between 33 and 43 users (1.8 s at 33, 2.3 s at 43), passes 5 s at about 67 users.
* Errors above 1 % from about 85 users; above 5 % from about 106 users; at 200 users p95 about 26 to 28 s and 24 to 38 % errors. Errors are connection resets and 30 s client timeouts (no graceful 503 shedding). Memory peak 562 MB.

## Findings (logged in bugs/known-issues-and-risks.md, "Performance findings", PERF-01..PERF-07)
1. Single Node thread is the capacity limit: about 20 to 25 req/s for the mixed workload. Any heavy synchronous request delays all others (head-of-line blocking), so even trivial `GET /doctors` has p95 about 1 s in the mixed run.
2. `GET /appointments` for a date range returns up to 500 decrypted rows (195 to 270 KB, 250 to 430 ms CPU each, silently capped at 500, no paging/total); a single day is 40 KB / about 45 ms. Front-desk screens that load wide ranges collapse at 25 users. Note: my PF-07 uses 7 to 180-day ranges, which is heavier than a day view; the endpoint still has no safe upper bound.
3. Patient search cost grows with the number of matches (surname with 844 matches: 75 to 85 ms single user vs about 5 ms for a unique MRN); p95 891 ms at 25 users.
4. Login is CPU heavy by design (PBKDF2 600k): about 320 ms each; login bursts use 230 to 315 % CPU on the libuv pool and stall other requests. 25 users logging in at the same moment: login p95 up to 4 s.
5. `GET /reports/outstanding` returns every outstanding invoice (255 KB for 10k-patient data, unpaged); `reports/revenue?groupBy=doctor` 130 to 220 ms single user.
6. No overload protection: connection resets/timeouts instead of 503 or queue limits.
7. Memory climbs quickly to 350 to 480 MB under load (V8 heap growth) and reached 562 MB at 200 users; no leak proven in 10 min, 30 min soak not done.

## Run quality: be careful with the first pass
The first pass of most JMeter profiles and NBomber stages (folders stamped `20261114-233930`, `20261115-000410`, `-000617`, `-001842`, `-002941`) ran while the E2E agent's Playwright and app processes were active on the same machine (seen in the process list at 23:38). They show 3 to 60 % errors and 5 to 25 s latencies and are kept only as evidence, NOT as results. A 5-minute control run on a quiet machine (CPU 2 to 6 % idle) gave 0 % errors and 4 times better p95, so I repeated JMeter load, spike, stress (`20261115-012804`, `-015053`, `-015227`) and NBomber ramp, constant 25, spike, soak (`nbomber-20261115-021017`). The quiet-machine repeat is not guaranteed free of background noise either (Windows Defender, indexing were not controlled).

## NBomber licence (read exactly from the LICENSE file inside the NuGet package NBomber 6.7.1, "NBOMBER LICENSE AGREEMENT, Version 3.2, effective September 1, 2026", clause 2.6; NBomber.Http was removed again)
* "NBomber is free for personal use, including personal or hobby projects, benchmarks, tutorials, or the creation of educational or review content, including monetized content (such as blogs or videos). Personal use does not require a Commercial Subscription."
* "NBomber is free for academic use." (students for coursework/theses, educators for teaching, researchers for non-commercial academic research; stays free when affiliated with a university).
* "NBomber is not free for organizational use. Any use by, for, or on behalf of an organization including businesses, government agencies, non-profits, or other legal entities requires a valid Commercial Subscription." Commercial use needs an Activation Key; the licence is limited to the customer's internal operations.
* The package nuspec has `requireLicenseAcceptance=true`; at the end of each run the tool prints "THIS VERSION IS FREE ONLY FOR PERSONAL USE. You can't use it for an organization." The pricing page nbomber.com/pricing could not be fetched (DNS failure), so prices were not checked.
* Decision for the human: this coursework/academic project is probably covered by "academic use"; a real clinic or company using these scripts is organizational use and needs a paid subscription. JMeter (Apache-2.0) is the safe primary tool (KI-09).

## What was not done
* 30-minute soak (10 minutes only); 50,000-patient / 500,000-line volume (10k patients, about 70k rows); NBomber stress and 30-min soak on a verified quiet machine (the NBomber stress result from the first pass is contaminated and not quoted); the JMeter HTML dashboards exist for every run but were not reviewed one by one; no profiling of the Node process (root causes above are inferred from timings and code reading, not a CPU profile).
* Visit-read and prescription/dispensing flows are not in the scenarios (visits need the doctor role; PF-06 substitutes front-desk reads).

## Files
`testing/performance/{README.md, run-load-tests.ps1, jmeter/clinic-load.jmx, jmeter/build-plans.mjs, nbomber/ClinicLoadTests/, data/generate-bulk-data.ts, scripts/, reports/}`; appended: `testing/performance-test-strategy.md` (Results), `bugs/known-issues-and-risks.md` (Performance findings). A `jmeter.log` is written to the working directory by JMeter (project root).
