# Module report: M5 RX (Prescriptions & Lab Orders)

Date: 2026-11-14 · Folder `src/modules/prescriptions` · Layer 5 · Developer agent.

## Stories
| Story | Status | Evidence (tests in `src/modules/prescriptions/tests/`) |
|-------|--------|------|
| US-RX-001 Create prescription | Done | `prescription-create.test.ts` (TC-RX-001..004, controlled block, closed/unknown visit, non-doctor, encryption, 503 on dependency failure), `prescription-lifecycle.test.ts` (edit, issue, cancel, immutability, ownership, reads) |
| US-RX-002 Allergy + duplicate-therapy warning (advisory) | Done | `prescription-create.test.ts` (TC-RX-005..008, override stored encrypted + audited `rx.override`, no drug-class inference), `text-match.test.ts` |
| US-RX-003 Print prescription | Done (data API + UI print layout) | `prescription-lifecycle.test.ts` (TC-RX-009/010, audit `rx.print`, billing clerk 403, draft not printable) |
| US-RX-004 Create lab order | Done | `lab.test.ts` (configured list, visit open, cancel, list/filter) |
| US-RX-005 Enter lab result | Done | `lab.test.ts` (nurse entry, flag never computed, 404, numeric boundaries 0/100000/100001/-1, correction history, encryption, audit PHI-free) |
| Ports `prescriptionReader` / `prescriptionDispenseCallback` | Done | `dispense-ports.test.ts` + `inv-integration.test.ts` (REAL INV module: worklist, partial then full dispense, over-dispense rollback, cancelled refused) |

## Endpoints
Per `specs/api-specification.md` section 8, plus two documented additions: `GET /prescriptions/drugs?q=` (rx.write; drug picker over INV `SearchCatalogue`, because doctors lack `inventory.read`) and `GET /lab-orders/tests` (lab.order; configured test names). `POST /prescriptions/check` accepts `patientId` OR `visitId`. Full table in `src/modules/prescriptions/README.md`. Every route uses `Authorize(permission)`, Zod `.strict()`, `SendOk`/`AppError`.

## Permissions used
rx.read (list/get, visit list), rx.write (create/patch/check/issue/cancel/drug search), rx.print (print), lab.order (order, cancel, test list), lab.result (result), lab.read (list). Admin holds none. Notes and override reason are hidden from readers without rx.write (pharmacist/nurse).

## Events
Emitted after commit, IDs only: `PrescriptionIssued {prescriptionId, patientId}`, `PrescriptionCancelled {prescriptionId}`, `LabResulted {labOrderId}` (also on correction). Consumed: `DispensationRecorded` (idempotent reconcile of prescription status; the quantity itself is applied synchronously through the callback inside INV's transaction).

## Files created
Backend: `index.ts`, `module.manifest.json` (added nav item "Lab orders" `/prescriptions/labs`), `README.md`, `types/rx-types.ts`, `validation/rx-schemas.ts`, `repository/{prescription,lab}-repository.ts`, `service/{allergy-check,catalogue,default-externals,dispense-ports,external-ports,lab-order,lab-presenter,lab-result,line-resolver,prescription,prescription-presenter,prescription-query,rx-deps,rx-settings,text-match,build}-service(.ts)`, `events/rx-subscriptions.ts`, `routes/{prescription,lab,route-support}.ts`.
UI: `ui/module-ui.tsx`, `rx.css`, `rx-api.ts`, `use-load.ts`, `use-editor.ts`, `editor-logic.ts`, `prescription-editor.tsx`, `prescription-page.tsx`, `prescriptions-page.tsx`, `prescriptions-panel.tsx`, `drug-picker.tsx`, `line-grid.tsx`, `warning-panel.tsx`, `print-page.tsx`, `labs-page.tsx`, `labs-panel.tsx`, `lab-order-form.tsx`, `lab-result-dialog.tsx`, `status-badge.tsx`, `visit-extension.tsx`.
Seed: `database/seeds/steps/rx-seed.ts` (order 70, registration line already present in `index.ts`). Tests: 10 files under `tests/` + `tests/helpers/rx-harness.ts`.

## Commands run (real results)
- `npx vitest run src/modules/prescriptions`: 10 files, 131 tests, all passed.
- Coverage (`--coverage`, non-UI files of the module): statements 98.34 %, branches 91.32 %, functions 100 %, lines 99.16 % (services folder 98.46 % statements). Target >= 80 % met.
- `npx eslint src/modules/prescriptions database/seeds/steps/rx-seed.ts`: 0 errors, 0 warnings.
- `npx tsc --noEmit -p .`: no errors in RX files; one pre-existing error elsewhere: `src/modules/reports/service/outstanding-report.ts(16,10) TS2532` (not RX; RPT agent).
- `npx depcruise --config .dependency-cruiser.cjs src/modules/prescriptions database/seeds/steps/rx-seed.ts`: no violations (225 modules).
- Not done: UI was type-checked and linted but not rendered in a browser (no Playwright run); the real PAT/VIS modules are exercised only through mocked adapters (`default-externals.test.ts`); no full-app boot test.

## Design notes and deviations
1. Print endpoint returns JSON (envelope) for the UI `PrintLayout`, not an HTML string (api-spec says "printable HTML view"). Notice text is the brief's: "Printed prescription only — no electronic transmission; controlled substances not supported". It carries no notes, diagnosis or allergy text.
2. Lab result corrections (AC-RX-005-3): schema has one `lab_results` row per order and no history table, and specs/migrations are not mine to change. The previous values are kept in the encrypted `result_enc` JSON `{value, history[]}`; unit/flag/range plaintext columns hold the current version. A real history table would be cleaner (see Needs).
3. Max duration (BR-RX-05, CQ-020): setting `rx.maxDurationDays`, DISABLED by default (only whole days >= 1; technical field bound 100000). `data.json` suggests 365 but that is not a human-approved value, so it is not the default. TC-RX-003 "max accepted / max+1 rejected" passes when the setting is configured (tested with 365).
4. Lab numeric bound 0..100000 comes from `data.json` `boundaries.labValue` (TC-RX-015); configurable via `rx.labNumericMax`; applies only to plain numbers, text results are free.
5. Default lab tests = the two names in `data.json` (names only, no ranges), configurable `rx.labTests`.
6. "Active prescription" for duplicate therapy (BR-RX-06 / A25) is my definition: issued/partially dispensed/dispensed, `issued_at + duration_days` not yet passed. Flagged assumption for BA to confirm. Duplicates inside one prescription are also warned.
7. `ApplyDispensedQuantity` refuses draft and cancelled prescriptions (brief said "draft/issued -> partially_dispensed"; dispensing a draft is not meaningful and INV already blocks it).
8. Cancel: allowed for draft and issued (nothing dispensed yet); rejected once partially dispensed/dispensed. Cancel reason is stored in the plain `cancel_reason` column (schema), max 200 chars; UI tells users to avoid identifiers is not enforced, only the 200-char limit.
9. Break-glass: RX reads are permission-based (rx.read for D/N/P), not patient-record access; the session's active `breakGlassId` is copied into RX audit rows of reads. `RegisterBreakGlassChecker` is not called.
10. Doctor identity: the session user is mapped to a staff profile through AUT `ListDoctors()` (`userId` match); non-doctors with rx.write get 403.
11. Controlled-substance block reads an optional `isControlled` flag on INV `GetItem` (not exposed today; INV schema CHECK forbids controlled items), so the block is defensive and tested through a fake.
12. Visit linkage uses VIS `IsVisitOpen` and `GetVisitSummaryForBilling` (IDs only) from the real `src/modules/visits/index.ts`. Dependency failures fail closed with 503 `DEPENDENCY_UNAVAILABLE` (allergy check is never silently skipped).

## Defects found
- During testing I found and fixed my own bug: `POST /prescriptions/check` compared the typed drug name instead of the catalogue name when `itemId` was given (fixed with `ResolveDrugNames`, covered by a test). No open defects in RX.
- Kernel limitation (low): `ApiError` in `shared/ui-kit/api-client.ts` drops extra error fields, so the UI cannot read `warnings` from the 409 `ALLERGY_WARNING` body. Workaround: the UI calls `/prescriptions/check` first (hence the `visitId` option) and sends `overrideReason` when warnings exist.

## Needs from others
- SET: add settings `rx.maxDurationDays` (int, 0 = disabled), `rx.labTests` (JSON array of names), `rx.labNumericMax` (int) to `SETTING_DEFINITIONS` so Admin can edit them; RX falls back to neutral defaults while they are absent. (`clinic.name/phone/address` already exist.)
- Specs/schema owner: a `lab_result_history` table (or ADR accepting the encrypted-JSON history); update api-spec section 8 for the two added GET endpoints, `check` with `visitId`, and the JSON print response.
- INV: expose `isControlled` on `ItemView` if controlled items are ever allowed (currently schema forbids).
- Shared ui-kit: let `ApiError` carry extra error fields (e.g. `warnings`) so the UI need not pre-check.
- VIS: embed `VisitPrescriptionsTab` / `VisitLabsTab` from `src/modules/prescriptions/ui/visit-extension.tsx` (UI-to-UI import, not an `index.ts` import; if the dependency rules forbid it, VIS keeps the existing link tabs which already work with `?visitId=`).
- Integration pass: confirm `app-root` wiring of `provides` ports from RX (`prescriptionReader`, `prescriptionDispenseCallback`) and that SET exposes the module state; PAT `GetAllergies` is called with the viewer and writes its own `allergy.read` audit row (extra audit rows per warning check are expected).

## Open questions
- CQ-020: approved default for max prescription duration (setting stays disabled until then).
- A25: is the "active prescription" definition (course not yet ended) acceptable?
- May a nurse (rx.read, no rx.write) see the doctor's prescription notes? Currently hidden (minimum necessary).
