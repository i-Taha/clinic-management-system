# Defect reports

Generated from files on 2026-12-04. Sources: `CLINIC\bugs\bug-log.md`, `CLINIC\planning\reviews\independent-review-1.md` (with its "Remediation status" table and `planning\module-reports\FIX-2.md`), `CLINIC\bugs\known-issues-and-risks.md`. Counts in this file were derived by script from those files. See `defect-process.md` for how defects are logged.

Severity scale (from `bug-log.md`): Critical = PHI exposure, security bypass, data loss, audit integrity broken, app cannot start; High = major feature unusable, wrong money or clinical data; Medium = feature impaired, workaround exists; Low = cosmetic or minor. Review findings add "Info". Result: **no Critical and no High finding anywhere in these sources.**

## 1. Bug log (`bugs/bug-log.md`): 6 bugs

| ID | Title | Module / story | Severity | Priority | Status | Found by | Fixed in | Evidence |
|----|-------|----------------|----------|----------|--------|----------|----------|----------|
| BUG-001 | False "Your session has ended" banner on first visit to the login page | Shell UI / TS-006 | Low | P2 | Closed | Developer (browser check of built app), 2026-11-14 | S0 (uncommitted) | Closed: verified manually in the browser; no automated regression test (KI-19) |
| BUG-002 | `index.html` cached for 1 hour: after an upgrade users keep the old UI | Shell server / TS-003 | Medium | P1 | Closed | Developer, 2026-11-14 (stale JS bundle after rebuild) | S0 (uncommitted) | Regression test `src/app/tests/application.test.ts` "static UI serving (regression BUG-002)" |
| BUG-003 | `stop-clinic.bat` used `timeout /t`, which resolves to a different program in some shells | Scripts / TS-003 | Low | P3 | Closed | Developer, 2026-11-14 (script run from Git Bash) | S0 (uncommitted) | Manual script re-run: "Stopping... Stopped." no errors; no automated test |
| BUG-004 | Signing in from the /login route lands on "Page not found" | Shell UI / US-AUT-001 | Low | P3 | Fixed (2026-11-15) | Tester (E2E-1 Playwright), 2026-11-14 | S6, 2026-11-15, FIX-1 | `bugs/evidence/BUG-004-login-route-page-not-found.png`; `auth.spec.ts` BUG-004 test (fixme removed, passes) |
| BUG-005 | Module screens open for roles lacking the permission (/users, /appointments/schedules): the shell gates a module by ANY of its nav items | Shell UI / US-AUT-002 | Medium | P2 | Fixed (2026-11-15) | Tester (E2E-1), 2026-11-14 | S6, 2026-11-15, FIX-1 | `bugs/evidence/BUG-005-doctor-users-page.png`, `BUG-005-receptionist-schedules-page.png`; 9 `rbac.spec.ts` + `users.spec.ts` rows now pass; `route-access.test.ts` (3) |
| BUG-006 | Signing a note without a chief complaint shows only "The visit is incomplete"; the actionable field message is dropped | VIS UI / US-VIS-004 | Low | P3 | Fixed (2026-11-15) | Tester (E2E-1), 2026-11-14 | S6, 2026-11-15, FIX-1 | Playwright error context; `visits.spec.ts` BUG-006 test passes; `form-errors.test.ts` (2) |

Notes: BUG-001..003 are Closed (verified by test or manual check; "independent verification pending" for BUG-001). BUG-004..006 are Fixed on 2026-11-15 and the previously `test.fixme` Playwright tests now pass (FIX-1: 210 passed, 1 skipped), but the lifecycle step Verified (by the Tester) is still pending. "Fix commit" is "uncommitted" in the log for all six (no commit id recorded).

Additional items found while fixing (`FIX-2.md` "Defects / risks found"), not in `bug-log.md`: Medium, backup manifest `auditHeadHash` was always null in real backups (audit port had no `GetHeadHash`), fixed in FIX-2; Low, the "minus one for the backup.restore row" in the audit-loss warning is an approximation (open, accepted).

Observations from E2E-1 deliberately not logged as defects (`E2E-1.md`): 3-session cap eviction (KI-21), invoice editor double-click race (KI-22), raw lowercase status badges on prescriptions and labs, nurse role has no dashboard (permission matrix).

## 2. Independent review 1 findings F-01..F-19 (`independent-review-1.md`, 2026-11-15): 19 findings

Remediation status is from the "Remediation status" table of the review and `FIX-2.md`. Re-test of the fixes is by new unit and API tests (Vitest 1209 passed) and one E2E run; the malformed-URI, altered-audit-log restore and wrong-author tests were NOT re-run against a live `dist` server (`FIX-2.md`).

| ID | Title | Severity | Module | Status | Remediation note |
|----|-------|----------|--------|--------|------------------|
| F-01 | Malformed percent-encoded path trips a module circuit breaker (500, repeatable 503 for 30 s) | Medium | App / shared http | Fixed 2026-11-15 (FIX-2) | `IsClientCausedError`, URIError to 400; test module-loader.test.ts |
| F-02 | Master key stored as plain base64 file, DPAPI wrapping not implemented | Medium | Shared crypto | Open (not attempted in FIX-2) | - |
| F-03 | Restore does not verify the audit chain or compare the manifest head hash | Medium | SET | Fixed 2026-11-15 (FIX-2) | Audit check in verify and restore, 422 BACKUP_AUDIT_CHAIN_FAILED; restore tests |
| F-04 | Admin can set another user's password and then read PHI (no forced change on create) | Medium | AUT | Fixed 2026-11-15 (FIX-2) | Admin-created users always forced to change password; residual: Admin still chooses the initial password |
| F-05 | Route-authorization self-check not run at startup | Medium | App | Fixed 2026-11-15 (FIX-2) | `EnforceRouteAuthorization` at bootstrap; module-loader tests |
| F-06 | Service-level denials (note, prescription, report) not audited | Medium | VIS, RX, RPT | Fixed 2026-11-15 (FIX-2) | Audit rows outcome=denied (note.edit_denied, note.sign_denied, rx.denied, report.denied) |
| F-07 | Account enumeration: locked account answers 423, unknown user 401 | Low | AUT | Fixed 2026-11-15 (FIX-2) | Locked account now answers generic 401; lock and audit kept |
| F-08 | Login rate limit keyed by IP only (clinic-wide lockout) | Low | Shared http | Open (not attempted in FIX-2) | - |
| F-09 | Settings shown (session timeout, lockout, min length) are not applied | Low | AUT, SET | Open (not attempted in FIX-2) | - |
| F-10 | Free-text reasons and some C3 values stored in plaintext | Low | Multiple (AUT, BIL, RX, PAT) | Open (not attempted in FIX-2) | - |
| F-11 | Tax calculation intermediate products can exceed 2^53 for absurd invoices | Low | BIL | Open (not in scope of FIX-2) | - |
| F-12 | Expiry boundary mismatch between service and DB trigger | Low | INV | Open (not in scope of FIX-2) | - |
| F-13 | `backup.directory` accepts any absolute path | Low | SET | Open (not in scope of FIX-2) | - |
| F-14 | `/api/health` unauthenticated and returns module detail | Low | App | Open (not in scope of FIX-2) | - |
| F-15 | `NODE_ENV=test` lowers PBKDF2 and disables rate limiting | Low | Shared config | Open (not in scope of FIX-2) | - |
| F-16 | Seeded demo accounts not forced to change password, no warning | Low | AUT | Fixed 2026-11-15 (FIX-2) | Startup DemoAccountCheck, Admin banner; NOT done: production block for npm run seed, release checklist item |
| F-17 | No object-level scope: any Doctor/Nurse reads any patient (role-only) | Info | PAT, VIS, RX | Open (not in scope of FIX-2) | - |
| F-18 | Audit chain cannot detect deletion of newest rows (known limitation) | Info | AUD | Open (not in scope of FIX-2) | - |
| F-19 | 71 lint warnings in src (limits exceeded) | Info | All modules (lint) | Open (not in scope of FIX-2) | - |

Review verdict: approve with conditions for the local demo with synthetic data; not recommended for real PHI until F-02, F-03, F-04, F-16 are closed (F-03, F-04, F-16 are now fixed in code; F-02 remains open). Blocking-for-PHI list in the review: F-02, F-03, F-04, F-16; before release gate: F-01, F-05, F-06 (all three fixed).

## 3. Known issues KI-01..KI-22 (`bugs/known-issues-and-risks.md`): 22 items

Limitations and anticipated risks, "not defects yet". Status as recorded.

| ID | Type | Description | Owner | Status |
|----|------|-------------|-------|--------|
| KI-01 | Security decision | Requirement is to store passwords with SHA-256 | Security Expert | Open (needs approval) |
| KI-02 | Limitation | App binds to 127.0.0.1 only; no other workstation can reach it | Architect | Accepted |
| KI-03 | Limitation | Card payments are SIMULATED; no real gateway; no card data stored | BA | Accepted |
| KI-04 | Limitation | Prescriptions are printable only; no e-prescribing; controlled-substance e-prescribing (DEA 21 CFR 1311) out of scope | BA | Accepted |
| KI-05 | Compliance | Software alone cannot make the clinic HIPAA compliant; needs policies, training, BAAs, physical safeguards, risk analysis, legal review | Human | Open |
| KI-06 | Regulatory | HHS Security Rule overhaul (NPRM Jan 2025: mandatory MFA/encryption, etc.) is pending; final rule reportedly delayed to about mid-2027 | Security Expert | Open |
| KI-07 | Limitation | State not specified; record retention and stricter state privacy laws unknown (CQ-012) | Human | Open |
| KI-08 | Technical risk | Field-level encryption limits SQL search/sorting on encrypted columns (e.g | Architect | Open |
| KI-09 | Tooling/licensing | NBomber licensing terms differ for personal vs organizational use; JMeter needs Java | Tester | Open |
| KI-10 | Technical risk | SQLite single-writer model; heavy concurrent writes can queue | Architect | Open |
| KI-11 | Technical risk | better-sqlite3 is a native module; install may need prebuilt binaries or build tools on some Node versions | Developer | Mitigated (verified on dev machine only) |
| KI-12 | Limitation | Clinical content (ICD-10 subset, drug and allergy class list, reference ranges) must come from cited, approved sources; AI must not invent it (G-12) | BA | Open |
| KI-13 | Risk | Time-based rules (lockout, inactivity) are slow to test | Tester | Open |
| KI-14 | Risk | Backup key loss makes backups and the encrypted database unrecoverable | Admin | Open |
| KI-15 | Limitation | No multi-workstation concurrent use; "several users taking turns" on one machine | Architect | Accepted |
| KI-16 | Limitation | Single local browser session store; closing the app process ends sessions | - | Accepted |
| KI-17 | Security limitation | Master key is stored as a file under data/keys hardened with icacls (best effort, result not verified in Sprint 0); the Windows DPAPI wrapping chosen ... | Security Expert | Open |
| KI-18 | Quality | 10 lint warnings remain (complexity above 10 or length limits in LoadConfig, ParseEnvText, RedactValue, ErrorHandler, ApiRequest, BuildApplication, Au... | Developer | Open |
| KI-19 | Quality | React UI components and the login page have no automated tests yet | Tester | Open |
| KI-20 | Convention | The PascalCase-function lint rule is strict for function declarations and methods, but function-typed variables and parameters may also be camelCase (... | Reviewer | Open |
| KI-21 | Test-design risk | The server allows only 3 concurrent sessions per user; the 4th login ends the oldest session | Tester | Open |
| KI-22 | Usability risk | Invoice editor builds each save from the last loaded invoice; two quick "Add service" clicks can overwrite the first line (observed during E2E-1 devel... | Developer | Open |

Stale entry: KI-18 says 10 lint warnings; the current baseline is 83 warnings, 0 errors (`FIX-2.md`).

## 4. Performance findings PERF-01..PERF-07 (found by the load tests, PERF-1, 2026-11-15)

| ID | Type | Description | Status |
|----|------|-------------|--------|
| PERF-01 | Performance defect (P2) | GET /appointments?from&to returns up to 500 decrypted rows (195 to 270 KB, 250 to 430 ms CPU per call single-user) and is silently capped at 500 with ... | Fixed 2026-11-15 (FIX-1): `page`/`pageSize` (default 50, max 200), `meta.total` + `hasMore`, only the page is decrypted; wide range 592 ms to 66 ms single-user on the 10k-patient / 20k-appointment test DB; UI follows `hasMore` (bounded to 1000 rows with a banner). Re-test under load pending |
| PERF-02 | Performance defect (P2) | Patient search p95 891 ms (surname), 733 ms (MRN), 701 ms (patient detail) at 25 users, budget 500 ms | Partly fixed 2026-11-15 (FIX-1): search was already paged (25, max 100); now COUNT/LIMIT in SQL for MRN/DOB/phone and, for names, only the two name fields of the candidates are decrypted, the full record only for the page; `meta.hasMore` added. Surname with 844 matches 55 ms to 41 ms single-user (about 25 %); the remaining cost is one AES-GCM decrypt per candidate name (needed to sort by name). The 25-user p95 (queueing on one thread) is not re-measured |
| PERF-03 | Capacity risk (P2) | Mixed day at 25 users (think 1 s): p95 1.1 to 1.3 s (JMeter), 2.6 s (NBomber), budget 300/500 ms; throughput ceiling 20 to 25 req/s on one Node thread... | Open |
| PERF-04 | Performance risk (P3) | Login costs about 320 ms CPU (PBKDF2 600,000); login bursts use 230 to 315 % CPU on the libuv pool and stall other requests; 25 simultaneous first log... | Accepted |
| PERF-05 | Robustness defect (P3) | No overload protection: beyond about 85 users the app answers with connection resets and 30 s timeouts (24 to 38 % errors at 200 users) instead of a q... | Fixed 2026-11-15 (FIX-1): `OverloadGuard` on the API router (config `MAX_CONCURRENT_REQUESTS` 64, `MAX_EVENT_LOOP_LAG_MS` 1500, `OVERLOAD_RETRY_AFTER_SECONDS` 2; 0 turns a check off) answers 503 `SERVER_BUSY` + `Retry-After` in the standard envelope; `/api/health` is not guarded. Local check with limit 2: 30 parallel logins gave 2x 200 and 28x 503 in 340 ms total. The stress profile was not re-run |
| PERF-06 | Performance risk (P3) | GET /reports/outstanding returns every outstanding invoice unpaged (255 KB at 10k patients); reports/revenue?groupBy=doctor takes 130 to 220 ms single... | Partly fixed 2026-11-15 (FIX-1): `GET /reports/outstanding` now pages the invoice rows (`page`, `pageSize` default 50 max 200, `sections[0].paging`), summary and ageing buckets still cover all invoices, CSV export stays complete. `revenue?groupBy=doctor` cost is unchanged (open) |
| PERF-07 | Test gap | 30-minute soak and the 50,000-patient / 500,000-line volume were not run (10-minute soak, 10k patients) | Open |

Evidence: `CLINIC\planning\module-reports\PERF-1.md`, `CLINIC\testing\performance\reports\`. The load budgets were not re-measured after the fixes (single-user timings only, `FIX-1.md`).

## 5. Review findings carried as known issues (REV1-*)

Open findings of review 1 that were explicitly not attempted: REV1-F02, REV1-F08, REV1-F09, REV1-F10 (same items as F-02, F-08, F-09, F-10; REV1-F02 is the same root cause as KI-17). They are counted once, as F-xx, in `defect-analysis.md`.
