# Module report: M8 RPT (Reports & Dashboard)

Status: backend, UI, tests done. RX/BIL/AUD-dependent widgets/reports degrade to "Not available" until those modules register their queries (see "Needs from others").

## Stories
| Story | Status | Evidence (tests in `src/modules/reports/tests/`) |
|-------|--------|-------------------------------------------------|
| US-RPT-001 role dashboards | Done | `dashboard.test.ts`: widgets per role (it.each x5), values from queries, degrade when query missing/throws/malformed, doctor scoping, 30 s cache (TTL-1 ms cached / TTL recompute), 5 events invalidate, subscriptions == manifest, widget 403 audited (AC-RPT-001-2), nurse 403, 401. AC-RPT-001-3 (p95 < 500 ms for 25 users): not load-tested; cached aggregates only, no I/O beyond owning queries |
| US-RPT-002 appointment + patient reports | Done | `reports.test.ts`: counts by day/status, default 30-day range, end before start -> 400 field message (AC-RPT-002-2), 366-day cap, bad dates, unknown params, empty range, doctor forced to own data, patients report roles |
| US-RPT-003 revenue + outstanding | Done (data pending BIL) | net of approved refunds, group by day/service/doctor (doctor name via AUT), ageing buckets and 30/31/90/91 boundaries, degrade when BIL queries absent, partial degrade (no payments-by-method), 403 for other roles. Verified with fake BIL queries only |
| US-RPT-004 stock + expiry | Done | `reports.test.ts`: stock, low flag, expired/near-expiry, settings window (45), invalid setting falls back to 30, 400 on bad window, role limits |
| US-RPT-005 CSV + print export | Done | `export.test.ts`: CSV + exactly one audit row with reason (no data values in audit), reason required (min 5 / max 200 / whitespace), 403 for 5 roles, 401, fail-closed when audit fails (500, no data), 422 when unavailable, formula injection (`= + - @ TAB CR`), row cap (5000 ok, 5001 refused), money formatting, print audit |

## Endpoints
GET `/dashboard`, GET `/dashboard/widgets/:widgetId`, GET `/reports` (catalogue, added), GET `/reports/{appointments,patients,revenue,outstanding,stock}`, GET `/reports/:name/export`, POST `/reports/:name/print` (added, audits print). Details in `src/modules/reports/README.md`.

## Permissions used
`reports.view`, `reports.export` (every route has `Authorize`; `FindUnauthorizedRoutes` clean; each route 401 without session and 403 for the nurse; matrix in `rbac-contract.test.ts`). Report-level role checks (A/R/D, A/B, A/P) are additionally enforced in the service and audited as `report.denied`.

## Events
Emitted: none. Consumed (invalidate dashboard cache): PatientRegistered, PatientUpdated, PatientDeactivated, PatientReactivated, AppointmentBooked, AppointmentRescheduled, AppointmentCancelled, PatientCheckedIn, VisitStarted, VisitCompleted, PrescriptionIssued, PrescriptionCancelled, DispensationRecorded, StockLow, StockNearExpiry, InvoiceIssued, InvoiceVoided, PaymentRecorded, RefundApproved. (Manifest `eventsConsumed` updated to the same list; the manifest previously listed 4.)

## Edits in OTHER modules (exactly these files; nothing else outside `src/modules/reports`, this report and `reports/README.md`)
New files (read-only `ReportQueryPort` registrations, `RegisterReportQueries(ctx)`; a no-op when `ctx.reports` is absent so existing unit-test contexts keep working):
- `src/modules/patients/reports/report-queries.ts` (`patients.registeredByDay`, `patients.totals`)
- `src/modules/appointments/reports/report-queries.ts` (`appointments.countByDay`, `appointments.countByStatus`)
- `src/modules/visits/reports/report-queries.ts` (`visits.summary`, `retention.lastEncounterByPatient` for SET)
- `src/modules/inventory/reports/report-queries.ts` (`inventory.stockStatus`, `inventory.expiringBatches`)
- `src/modules/auth/reports/report-queries.ts` (`staff.doctorNames`, needed to map session user -> doctor staff id and to name doctors)

One import line + one call `RegisterReportQueries(ctx);` added in `CreateModule` of:
- `src/modules/patients/index.ts`, `src/modules/appointments/index.ts`, `src/modules/visits/index.ts`, `src/modules/inventory/index.ts`, `src/modules/auth/index.ts`

One new unit test per registration (real in-memory DB + real migrations): `src/modules/patients/tests/report-queries.test.ts`, `src/modules/appointments/tests/report-queries.test.ts`, `src/modules/visits/tests/report-queries.test.ts`, `src/modules/inventory/tests/report-queries.test.ts`, `src/modules/auth/tests/report-queries.test.ts`.

Query results contain counts and IDs only (the retention query returns patient IDs + timestamps, no PHI). All SQL uses `?` params; date inputs validated with Zod.

## Files created in RPT (`src/modules/reports/`)
`index.ts`, `module.manifest.json` (updated), `README.md`; `types/{query-contract,report-types}.ts`; `validation/report-schemas.ts`; `repository/report-query-gateway.ts` (only data path, no SQL); `service/{dates,report-access,doctor-directory,report-support,appointment-report,patient-report,revenue-report,outstanding-report,stock-report,report-service,csv-writer,export-service,dashboard-widgets,dashboard-service,build-services}.ts`; `routes/{route-support,dashboard-routes,report-routes}.ts`; `events/invalidation-subscriptions.ts`; `ui/{module-ui.tsx,dashboard-page,report-page,reports-page,report-filters,report-view,reason-dialog}.tsx`, `ui/{reports-api,use-load,format}.ts`, `ui/reports.css`; `tests/{test-harness,dashboard,reports,export,rbac-contract}.ts`. UI: role dashboard cards (auto refresh 30 s, rise animation 220 ms, reduced-motion respected), catalogue, report pages with date filters and inline validation, summary tiles, tables, print layout via `PrintLayout`, export/print reason dialog; CSS only (no inline styles). UI was type-checked and linted, NOT exercised in a browser.

## Commands and real results
- `npx vitest run src/modules/reports`: 4 files, 81 tests passed. Coverage (reports folder, includes test harness): statements 95.45 %, branches 83 %, lines 97.97 %; services 96-100 %.
- `npx vitest run src/modules/patients src/modules/appointments src/modules/visits src/modules/inventory src/modules/auth`: 43 files, 528 tests passed (includes my 5 new test files; no existing test changed or broken).
- `npx vitest run src/app`: 4 files, 38 passed.
- `npx tsc --noEmit -p .`: no errors.
- `npx eslint src/modules/reports <my files in other modules>`: 0 errors. 2 warnings in RPT (complexity of `ReportPage` 13 > 10; `CreateHarness` 97 lines > 60, same as other modules' harnesses).
- `npx depcruise src/modules --config .dependency-cruiser.cjs`: no violations.
- Temporary cross-check (deleted afterwards): the real PAT/APT/VIS/INV/AUT queries on a migrated DB all parse with RPT's Zod contract schemas.

## Defects found
None in the finished modules. Observations: (low) APT groups by clinic-local day, PAT/VIS by UTC day (their storage); near midnight the same event can land on different days across reports. (low) INV `Today` is UTC while RPT's "today" is clinic-local; the INV query takes `today` from RPT.

## Deviations from specs (with reasons)
- Dashboard widget ids follow `data.json rbac.dashboardByRole` where data exists; `walkInQueue`, `vitalsPending`/`queue` (Nurse) not built: Nurse has no `reports.view` in the matrix; walk-in split needs an APT query by type (not requested). Receptionist shows waitingQueue (checked-in) instead.
- Added `GET /dashboard/widgets/:widgetId` (needed for TC-RPT-002 / AC-RPT-001-2), `GET /reports` and `POST /reports/:name/print` (print audit, BR-RPT-02). Spec lists only the other routes.
- Report views are not audited (aggregate, no PHI); denials, exports and prints are.
- Reason length bounds 5..200 chosen (spec says only "reason required"); row cap 5000 and range cap 366 days are my choices.
- Ageing buckets (30/60/90 days since issue) are a display grouping, not a payment-terms rule (no policy invented, G-12).

## Needs from others
- RX: register `prescriptions.issuedByDay` and `prescriptions.pendingDispense` (exact shapes in `src/modules/reports/README.md` section "Queries RX/BIL must register").
- BIL: register `billing.revenueByDay`, `billing.revenueByService`, `billing.revenueByDoctor`, `billing.paymentsByMethod`, `billing.outstandingInvoices` (same section; integer cents; refunds = approved only).
- AUD (optional): `audit.integritySummary` for the Admin auditAlerts widget.
- Shell: show AUD's integrity banner (AuditIntegrityFailed) for Admins; RPT did not touch the shell. Shell home route should point to `/dashboard`; shell print CSS should hide navigation (`cms-no-print`) so the print view is clean.
- Integration/QA: end-to-end test through `BuildApplication` once RX/BIL exist (not covered; RPT tests use fake query ports). `testing/automation/testdata/data.json` `seedExpectations` for RPT are still 0 placeholders. SET: `retention.lastEncounterByPatient` is now registered by VIS; patients with no visit are not listed (VIS cannot read patients), SET should treat missing patients accordingly.
- A real full-stack check that modules disabled by the Admin (module gate) hide their widgets was not done.

## Open questions
- Currency/format for money (no currency symbol shown; CQ on tax/currency is open).
- Should report views by Admin (aggregate data) be audited too? Currently not, per minimum-necessary and no PHI.
