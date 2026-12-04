# FIX-1: BUG-004/005/006, PERF-01/02/05/06 (Developer fix pass)

Date: 2026-11-15. Author: Developer agent. No git commands were run, no dependency was installed. Security properties (PBKDF2 iterations, RBAC, audit, encryption) are unchanged.

## What changed
### 1. Bugs
| Bug | Fix | Files |
|-----|-----|-------|
| BUG-004 `/login` lands on "Page not found" | `ModuleHost` has a `/login` route that redirects to `/` (role home) | `src/app/ui-shell/modules/module-host.tsx` |
| BUG-005 module gated by ANY nav item | New pure helper `ResolveRoutePermission` / `CanOpenRoute`: the URL is gated by the permission of the most specific nav item containing it (`/users/new` -> `users.read`, `/appointments/schedules` -> `schedules.manage`); no matching item = denied. API 403s unchanged | `src/app/ui-shell/modules/route-access.ts` (new), `module-host.tsx` |
| BUG-006 sign-note error hides the field | `ToMessage` appends the server field messages: "The visit is incomplete: Chief complaint is required before a note can be signed." The texts are fixed server strings (no record values, no PHI) | `src/modules/visits/ui/form-errors.ts` |

Tests: `src/app/tests/route-access.test.ts` (3), `src/modules/visits/tests/form-errors.test.ts` (2). `test.fixme` removed from `auth.spec.ts` (BUG-004), `rbac.spec.ts` + `users.spec.ts` (BUG-005), `visits.spec.ts` (BUG-006); the `rbac.knownDefects` block and `userFlow.knownDefectId` that only drove those fixmes were removed from `testing/automation/testdata/data.json`. Two pre-existing lint ERRORS in the Tester's files were also fixed without behaviour change (`playwright.config.ts` unused `appRoot`/`resolve`; `api-session.ts` useless initial assignment).

### 2. PERF-01 appointments paging, PERF-06 outstanding paging
* `GET /appointments`: new query params `page` (>= 1, default 1) and `pageSize` (1..200, default 50), Zod `.strict()` validation (out of range or non-numeric -> 400). `meta` = `page`, `pageSize`, `total`, `hasMore`. SQL `COUNT(*)` plus `LIMIT/OFFSET` with the same parameterized filter; only the rows of the page are decrypted and presented. The silent 500 cap is gone. The audit summary now records `count`, `total`, `page` (no PHI).
* Single-day view keeps working (`date=`): same rows, UI asks for `pageSize=200`.
* UI: `apt-api.ts` `LoadAppointments` follows `hasMore` (max 5 pages = 1000 rows); the calendar shows a warning banner "Showing the first N of M appointments" if the bound is hit; the queue page uses the new return shape.
* `GET /reports/outstanding`: `page` / `pageSize` (default 50, max 200); `sections[0].paging` = `{page,pageSize,total,hasMore}`; the summary figures and ageing buckets still cover every invoice; the CSV export is unpaged (complete). The report screen has a pager (Previous / Next, "Showing x to y of z"); print view prints the current page (see remaining issues).
* Spec: `specs/api-specification.md` row for `GET /appointments` only.
* Files: `appointment-repository.ts` (`List` offset + `Count`), `appointment-schemas.ts`, `appointment-service.ts`, `appointment-routes.ts`, `ui/apt-api.ts`, `ui/appointments-page.tsx`, `ui/queue-page.tsx`, `src/shared/ui-kit/api-client.ts` (meta type `hasMore`); reports: `validation/report-schemas.ts`, `types/report-types.ts`, `service/outstanding-report.ts`, `ui/report-view.tsx`, `ui/report-page.tsx`, `ui/report-filters.tsx`, `ui/reports-api.ts`, `ui/reports.css`.
* Tests: booking.test.ts "pages the list (PERF-01)" + 4 new validation cases; reports.test.ts "pages the outstanding rows ... (PERF-06)".

### 3. PERF-02 patient search
The endpoint already paged (default 25, max 100) but decrypted EVERY match (about 12 fields each) before slicing. Now: MRN / date of birth / phone searches use SQL `COUNT` + `LIMIT/OFFSET` (only the page is decrypted); name searches fetch the candidates narrowed by the blind indexes (`last_name_prefix_bidx`, `first_name_bidx`, both indexed in PAT 001) and decrypt only the two name fields (needed for the exact prefix filter and the name sort); the full record is decrypted only for the page (`FindByIds`). `meta.hasMore` added. Files: `patient-repository.ts` (`SearchPage`, `SearchNameCandidates`, `FindByIds`; old `Search` removed), `patient-search-service.ts`, `search-query.ts` (generic types), `patient-routes.ts`, `patient-types.ts`. Test: "PERF-02 ... one sorted page with total and hasMore".

### 4. PERF-05 overload protection
`OverloadGuard` (`src/shared/http/overload-guard.ts`), mounted first on the `/api/v1` router (so `/api/health` and static files are never refused). It answers `503` with the standard envelope, code `SERVER_BUSY` (added to `ErrorCode`) and `Retry-After`, when (a) in-flight API requests >= `MAX_CONCURRENT_REQUESTS` (default 64) or (b) the event-loop delay (100 ms timer drift sampler, unref'd) > `MAX_EVENT_LOOP_LAG_MS` (default 1500). `OVERLOAD_RETRY_AFTER_SECONDS` default 2. 0 disables a check. Config schema + loader + `.env.example` updated. Tests: `src/shared/http/tests/overload-guard.test.ts` (5: pass-through, lag 503 with header/envelope, health unaffected, concurrency limit + recovery, no-op), config test (defaults, override, invalid).

## Real command results
| Command | Result |
|---------|--------|
| `npx tsc --noEmit -p .` | exit 0, no errors |
| `npm run lint` | 0 errors, 83 warnings (all pre-existing style warnings: max-lines-per-function, security/detect-non-literal-regexp); before my pass it had 2 errors in testing/automation, fixed |
| `npm run deps:check` | "no dependency violations found (519 modules, 1066 dependencies cruised)" |
| `npm test` | 97 test files, 1198 tests, all passed (was 94 / 1184: +3 files, +14 tests) |
| `npm run build` | server bundle + Vite UI built ("built in 631ms") |
| `npm run test:ui` | 211 tests: **210 passed, 1 skipped (5.5 min)**. The 11 bug fixmes now pass (BUG-004 x1, BUG-005 x9, BUG-006 x1). The single skip is the conditional `TC-APT-016` (needs a free slot later today; the run happened on a Sunday, 2026-11-15) |

### Before / after timing (single user, p50 of 12 to 15 calls after a warm-up, built app on a temp DATA_DIR, port 4301, production mode, 10,030 patients, 20,015 appointments, 502 invoices; Intel i5-1035G1 laptop, other processes idle)
| Call | Before | After |
|------|--------|-------|
| `GET /appointments?from=today-90d&to=today+90d` (default paging) | 592 ms (max 736), 265 KB, 500 rows, silently capped, no total | **66 ms** (max 111), 27 KB, 50 rows, `total` 4561, `hasMore` true |
| `GET /appointments?date=2026-08-19` (single day, 74 rows) | 109 ms, 39 KB | 112 ms with `pageSize=200` (the UI call, 39 KB, all 74 rows); 54 ms with the default page of 50 |
| `GET /appointments?from=2026-02-01&to=2026-08-31&pageSize=200` (what the UI loops over) | not possible (cap 500) | 248 ms, 200 rows of 10,582 |
| `GET /patients?q=Carter` (844 matches, page of 25) | 55 ms (max 72) | **41 ms** (max 52) |
| `GET /patients?q=MRN-xxxxxx` | 2.1 ms | 2.3 ms |
| `GET /patients` (list) | 6.5 ms | 7.6 ms (noise) |
| `GET /reports/outstanding` (502 invoices in this DB, so small) | 22 KB | 6 KB first page (50 rows + full summary) |
| Overload (limit set to 2 for the check): 30 parallel logins | not tested | 2 x 200, 28 x 503 `SERVER_BUSY` with `Retry-After: 2`, whole burst 340 ms, `/api/health` 200 |

The scripts used are in the Claude scratchpad (not in the repo): `bench.mjs`, `day.mjs`, `flood.mjs`; the temp DB was built with `testing/performance/data/generate-bulk-data.ts` (PERF_VISITS=500, PERF_INVOICES=500, PERF_SLOTS=2000). No server is left running.

## Remaining issues / notes
* The print view of the outstanding report prints only the current page (export CSV is complete). A "print all" option was not built.
* Patient search: gain is modest (about 25 % single-user) because one AES-GCM decrypt per candidate name remains (sorting by name needs plaintext). Further gains would need an order-preserving search key or a bounded cache, both are security-design decisions and were not made. The 25-user p95 budget (500 ms) was not re-measured under JMeter; the earlier p95 numbers were dominated by single-thread queueing (PERF-03 stays open).
* `OverloadGuard` is measured only locally (30 parallel logins with limit 2). The stress profile (200 users) was not re-run, so the effect on the 24 to 38 % error rate is unproven. The in-flight limit mostly protects async work (login PBKDF2); the lag check is what sheds synchronous overload.
* `revenue?groupBy=doctor` cost (PERF-06 second half) is not changed. PERF-03/04/07 untouched.
* `specs/api-specification.md` was updated only for `GET /appointments`; the `/reports/outstanding` row and the SERVER_BUSY code are not yet in the spec (spec edits were limited to the one endpoint).
* The bulk performance feeders in `testing/performance/data/*.csv` were regenerated by the generator while preparing the temp DB and then restored from a backup copy.
