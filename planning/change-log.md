# Change Log

Owner: Project Manager. Records every meaningful change to approved specifications and plans. Approved specs are never silently overwritten. Updated 2026-11-15: entries CHG-002 to CHG-012 record changes that developers and testers made during build and fix passes. **None of them has human approval yet**; APR-009 authorised implementation, and the Gate 2 to 7 documents they touch are themselves unapproved. They are listed so the human can approve, reject or ask for rework.

## Change entry template
```
### CHG-NNN · Title
- Date:
- Requested by:
- Reason / business value:
- Affected artifacts: (stories, acceptance criteria, architecture/ADR, data model, API, tasks, tests, security, schedule)
- Impact estimate (points / sprints):
- Approval: APR-___ (approved / rejected / pending) · date
- Implemented in: (sprint / commit)
- Version of spec after change:
```

## Entries

### CHG-000 · Planning package v0.1 created
- Date: 2026-11-14
- Requested by: Human (approved master prompt and started planning)
- Reason: Initial specification, design, planning and quality documents for the Clinic Management System.
- Affected artifacts: all planning-stage documents.
- Impact: baseline.
- Approval: pending Gates 1 to 7.
- Version after change: 0.1

### CHG-001 · Re-sequence backlog and add sprints (PROPOSED)
- Date: 2026-11-14
- Requested by: Project Manager
- Reason: Registry baseline loads S2 to S5 at 41 to 49 points against an assumed velocity of 30 to 38. US-SET-005 (8 pts) to S1; S6 inserted; Hardening S7; Release S8.
- Affected artifacts: `id-registry.md` sprint column, `product-backlog.md`, `sprint-plan.md`, `burndown.md`, `release-plan.md`.
- Impact estimate: scope unchanged (230 pts); S0-S7 became S0-S8.
- Approval: **PENDING** (Gate 7). The sprint mapping in `sprint-reports.md` uses this allocation as the reference only; it is not approved.
- Implemented in: not as a time-boxed schedule (see CHG-002).

### CHG-002 · Delivery as parallel module builds instead of sequential sprints
- Date: 2026-11-14
- Requested by: human instruction to proceed with coding (APR-009) and executed by the main agent; recorded by PM afterwards
- Reason: modules were built by one Developer agent each in parallel (`module-build-brief.md`) rather than in S1 to S6 order, followed by INTEGRATION-1, E2E-1, PERF-1 and FIX-1.
- Affected artifacts: sprint plan timing, velocity method (no per-sprint measurement), Definition of Done (Playwright per story, independent review and demo per sprint not met), risk RISK-10, RISK-17, RISK-21.
- Impact: sprint boundaries are a reporting mapping only; accepted velocity 0.
- Approval: PENDING (human to accept or ask for a different governance approach).
- Implemented in: 2026-11-14 to 2026-11-15.

### CHG-003 · Schema and permission additions: `password_history`, `auth.changeOwnPassword`
- Date: 2026-11-14
- Requested by: AUT Developer agent
- Reason: "reject last 5 passwords" needs a table; non-admin roles need a permission to reach /account.
- Affected artifacts: `database/migrations/AUT/002-password-history.sql`; `specs/database-schema.sql`, `erd.mmd`, `data-model.md` (updates owed; the report does not say who applied them), permission matrix (50 vs 51 vs 52 count).
- Impact: schema-sync test red until specs updated; full suite later green.
- Approval: PENDING.
- Implemented in: S1.

### CHG-004 · `GET /appointments` paging (PERF-01)
- Date: 2026-11-15
- Requested by: Performance Tester finding, implemented by Developer (FIX-1)
- Reason: unbounded 500-row responses; p95 about 8 s at 25 users.
- Affected artifacts: API (`page`, `pageSize` default 50 max 200, `meta.total`, `hasMore`; silent 500 cap removed), UI (follows `hasMore`, bounded to 1,000 rows), tests; `specs/api-specification.md` row updated.
- Impact: single-user 592 ms to 66 ms on test DB; re-test under load pending.
- Approval: PENDING (spec was edited by the developer).
- Implemented in: S7 hardening (FIX-1).

### CHG-005 · `GET /reports/outstanding` paging (PERF-06)
- Date: 2026-11-15
- Requested by: Performance Tester finding, implemented by Developer (FIX-1)
- Affected artifacts: API (`page`, `pageSize`, `sections[0].paging`), report UI pager; summary and ageing cover all invoices; CSV export unpaged. **API spec not updated (owed).** Print view prints the current page only.
- Approval: PENDING. Implemented in: S7 (FIX-1).

### CHG-006 · Patient search internals (PERF-02)
- Date: 2026-11-15
- Requested by: Performance Tester finding, implemented by Developer (FIX-1)
- Affected artifacts: patient repository and search service (SQL COUNT/LIMIT; blind-index narrowing; decrypt only the page); `meta.hasMore` added. Security properties unchanged (encryption, audit).
- Impact: single-user 55 ms to 41 ms; 25-user p95 not re-measured.
- Approval: PENDING. Implemented in: S7 (FIX-1).

### CHG-007 · Overload guard: 503 `SERVER_BUSY` with `Retry-After` (PERF-05)
- Date: 2026-11-15
- Requested by: Performance Tester finding, implemented by Developer (FIX-1)
- Affected artifacts: new `OverloadGuard` middleware on `/api/v1`, error code `SERVER_BUSY`, config `MAX_CONCURRENT_REQUESTS` (64), `MAX_EVENT_LOOP_LAG_MS` (1500), `OVERLOAD_RETRY_AFTER_SECONDS` (2), `.env.example`. **API spec and configuration docs not updated (owed).** `/api/health` is exempt.
- Impact: local check only (30 parallel logins, limit 2: 2 x 200, 28 x 503); stress profile not re-run.
- Approval: PENDING. Implemented in: S7 (FIX-1).

### CHG-008 · UI route access gating by most specific nav item (BUG-005) and `/login` redirect (BUG-004), sign-note error text (BUG-006)
- Date: 2026-11-15
- Requested by: Tester defects, fixed by Developer (FIX-1)
- Affected artifacts: `route-access.ts`, `module-host.tsx`, `visits/ui/form-errors.ts`; tests; removal of `knownDefects` from `data.json`. API 403 behaviour unchanged.
- Approval: PENDING (defect fixes; Tester verification pending). Implemented in: S7 (FIX-1).

### CHG-009 · Additive endpoints, parameters, ports and settings not in the approved specs
- Date: 2026-11-14
- Requested by: Developer agents
- Reason and list: `GET /patients/privacy-notice`; `GET /visits`; `POST /visits/:id/diagnoses/:did/primary`; `GET /prescriptions/drugs`; `GET /lab-orders/tests`; `POST /prescriptions/check` accepting `visitId`; JSON print response instead of HTML; `GET /dashboard/widgets/:widgetId`, `GET /reports`, `POST /reports/:name/print`; `GET /audit/integrity-status`; `GET /inventory/items/:id`; `GET /dispensations/worklist`; `PUT /modules/:code`; optional `expectedUpdatedAt` and `active` filter on patients; inventory idempotency via `Idempotency-Key` or body field; new settings keys (e.g. `rx.maxDurationDays`, `appointments.cancellationCutoffMinutes`, `visits.requireDiagnosisToComplete`, `security.breakGlassEnabled`).
- Approval: PENDING. Spec updates owed (backlog B3). Implemented in: S2 to S6.

### CHG-010 · Test tooling and test data changes
- Date: 2026-11-14 to 2026-11-15
- Requested by: Tester agent
- Affected artifacts: root `package.json` and lockfile (devDependencies `@playwright/test`, `@axe-core/playwright`, scripts `test:ui`), `eslint.config.js` (testing/automation now linted), `testing/automation/testdata/data.json` corrections (phone format, 121-year boundary, nav and dashboard lists aligned to the permission matrix, messages). Test data only, no product change.
- Approval: PENDING. Implemented in: S1 (TS-007) and S7 (E2E-1).

### CHG-011 · Cross-module edits for report queries and shell wiring
- Date: 2026-11-14
- Requested by: RPT and Integration Developer agents
- Affected artifacts: one import plus one `RegisterReportQueries(ctx)` call in the `index.ts` of PAT, APT, VIS, INV and AUT, new `reports/report-queries.ts` files in those modules, RX, BIL and AUD (INTEGRATION-1), shell integrity banner, home route, print CSS, forced password change gate; manifest `eventsConsumed` for RPT updated from 4 to 19 events.
- Approval: PENDING. Implemented in: S6 and S7 (INTEGRATION-1).

### CHG-012 · Implementation deviations from acceptance criteria and business rules (confirmation needed)
- Date: 2026-11-14
- Requested by: Developer agents (flagged in module reports)
- List: AC-VIS-004-1 (signing does not set status Signed or complete the appointment); BR-APT-07 no-show after start plus grace (not slot end); queue refresh 10 s (A33 says 30 s); near-expiry default 30 days (data-model lists 60); half-up rounding (component design says banker's); void by Admin and BillingClerk (BR-BIL-07 says Admin only); phone required at patient creation; duplicate rule includes phone; temperature 30 to 43 C placeholder vs DB 25 to 45; TC-PAT-024 and TC-PAT-026 not implemented; `backup.retainCount` not implemented; restore without audit verification; blocklist 5,662 vs 10,000; CSRF token derived from session token; restore swaps content in place; PBKDF2-HMAC-SHA256 instead of plain SHA-256 (KI-01).
- Approval: PENDING (each needs a human or BA decision; see `approval-log.md`).
- Implemented in: S1 to S6.

### CHG-013 · Test-case and acceptance-criteria ID reconciliation (tester agent)
- Date: 2026-12-04
- Requested by: Tester / Business Analyst documentation agent (traceability gaps found in `deliverables/03-traceability/coverage-summary.md`)
- Reason / business value: 58 of 210 acceptance criteria named a test case that did not exist (11) or belonged to another story (47); 8 stories had fewer cases than criteria; 35 cross-cutting cases cited only a placeholder instead of a guardrail or NFR. The RTM could not be trusted at AC level.
- Affected artifacts: `specs/ba/acceptance-criteria.md` (TC reference inside each AC line, 157 lines, header sentence), `testing/test-cases/tc-*.md` (53 new cases, 35 cross-cutting Story / Req cells), `testing/traceability-matrix.md` (AC and TC lists, total 249 to 302), `specs/ba/requirements.md` section 7 (AC and TC ranges), `specs/ba/user-stories.md` ("Related test scenarios" per story), `deliverables/03-traceability/` (RTM.md, rtm.csv, coverage-summary.md regenerated; new `tools/build-rtm.mjs`, `id-fixes.md`). No AC text, product code, test automation, data.json or "Last result" cell was changed.
- Impact estimate: documentation only; the 53 new cases are "Not run" and need automation and a data.json update (keys marked "key to be added" in the cases).
- Approval: made by the tester agent, pending owner approval (every change is listed in `deliverables/03-traceability/id-fixes.md`; partial matches and ambiguities in its section 6).
- Implemented in: documentation pass 2026-12-04; verify with `node deliverables/03-traceability/tools/build-rtm.mjs --check`.
- Version of spec after change: acceptance-criteria.md DRAFT v0.1 (unchanged status).

### CHG-014 - Demo showcase role and user (exception to least privilege)
- Date: 2026-12-04
- Requested by: Owner (for client and investor demonstrations)
- Change: new role `showcase` that holds every permission, seeded user `demo` (password in `docs/credentials.md`), behind the environment flag `DEMO_SHOWCASE_ENABLED` (default false in the application and in tests; the one-click demo launcher `START-CLINIC-DEMO.bat` sets it true; any other start keeps it off). Flag off: sign-in refused with the generic response (audited), role hidden and not assignable. Flag on: works, with the banner "Showcase account: has every permission, for demonstration only". Reports and dashboards include the role; the user carries a placeholder doctor profile so clinical flows run. Separation-of-duty rules unchanged. Documented in security-design 4.5, credentials, configuration; KI-23.
- Approval: PENDING (owner approval; the approved permission matrix of the six roles is unchanged).
- Implemented in: demo showcase patch (auth, reports, config, seeds, docs, tests).
