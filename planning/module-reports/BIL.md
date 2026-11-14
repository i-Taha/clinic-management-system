# Module report: M6 BIL (Billing & Invoicing)

Folder `src/modules/billing`. Built by the Developer agent. Cross-module calls use the real `index.ts` of PAT (`PatientExists`, `GetPatientDisplayName`) and VIS (`GetVisitSummaryForBilling`), both verified present; tests use fakes.

## Stories
| Story | Status | Evidence (tests in `src/modules/billing/tests/`) |
|---|---|---|
| US-BIL-001 catalogue | Done | `catalogue-api.test.ts`: add, price 0/max/max+1/negative/fractional, duplicate code (409), deactivate leaves past invoices unchanged (AC-BIL-001-1..4), nurse/clerk cannot manage (TC-BIL-005) |
| US-BIL-002 invoice from visit | Done | `invoice-api.test.ts` "US-BIL-002" (completed visit, open visit 422, duplicate 409, void-then-recreate, issued immutable); `billing-contract.test.ts` "VisitCompleted consumer" (shell draft, idempotent, no system user -> skipped) |
| US-BIL-003 discounts and tax | Done | `tax-calculator.test.ts` (half-up incl. exact half cent, 0 rate, 100 percent, max price, data.json cases 825bp/10000 and 750bp/999); `invoice-api.test.ts` "US-BIL-003" (reason required, > subtotal 422, 100 percent, `billing.maxDiscountPercent` boundary, invalid-setting fallback, rate snapshot per invoice) |
| US-BIL-004 payments cash / simulated card | Done | `payment-api.test.ts`, `card-safety.test.ts`: cash to paid + receipt number, SIMULATED approve/decline (balance unchanged, audited failure), PAN/Luhn rejection in reference/token/names/reasons, no card columns, zero/negative/fractional amounts |
| US-BIL-005 partial payments / balance | Done | `payment-api.test.ts`: 40 of 100 -> partially_paid, overpayment 409 OVERPAYMENT, balance +1/-1/exact boundaries, outstanding list, idempotent key replay + 24 h expiry |
| US-BIL-006 refunds | Done | `refund-print-api.test.ts`: request, other admin approves (balance, status, event, audit), > paid rejected, pending reservation, requester cannot decide (403 SEPARATION_OF_DUTIES, audited denied), reject releases amount |
| US-BIL-007 print | Done | `refund-print-api.test.ts` "US-BIL-007": print data with clinic profile, lines, totals, SIMULATED notice, DRAFT flag, 404 no leak, audited `billing.invoice.print` |

UI (`ui/`): service catalogue, invoice list (status/outstanding filters), invoice editor (lines, discount, issue, void with reason dialog), payment dialog with SIMULATED badge and notice, refund request dialog + Refund requests tab (Admin), printable invoice/receipt via `PrintLayout` (DRAFT/VOID/SIMULATED marks, `cms-no-print` controls). Loading/empty/error states, inline validation. UI is type-checked and linted but NOT exercised in a browser or by axe in this pass.

## Endpoints (all `Authorize(permission)`, Zod `.strict()`)
GET/POST `/services`, GET/PATCH `/services/:id`; POST/GET `/invoices`, GET/PATCH `/invoices/:id`, POST `/invoices/:id/issue`, `/invoices/:id/void`, `/invoices/:id/payments` (optional `Idempotency-Key`), GET `/invoices/:id/print`; POST `/payments/:id/refunds`; GET `/refunds`; POST `/refunds/:id/approve|reject`. The skeleton `/services/_status` route was removed.

## Permissions, events
Permissions as per manifest (9, all used; RBAC test asserts equality). Emitted: InvoiceIssued, PaymentRecorded, RefundApproved, InvoiceVoided (after commit, IDs only). Consumed: VisitCompleted. Public interface: `GetInvoiceSummary`, `ListOutstanding`.

## Files (58 incl. tests/UI)
`index.ts`, `module.manifest.json` (unchanged), `README.md`; `types/{billing-types,ports}.ts`; `validation/billing-schemas.ts`; `repository/{service,invoice,payment,refund}-repository.ts`; `service/{tax-calculator,pan-guard,simulated-card-terminal,billing-deps,catalogue-service,invoice-draft-builder,invoice-presenter,invoice-service,payment-service,refund-service,print-service,idempotency-store,build-services}.ts`; `routes/{route-support,catalogue-routes,invoice-routes,payment-routes}.ts`; `events/billing-subscriptions.ts`; `adapters/default-adapters.ts`; `ui/*` (page, panels, dialogs, print, api, css); 10 test files. Also `database/seeds/steps/bil-seed.ts` (registration line already existed).

## Commands run (real results)
- `npx vitest run src/modules/billing`: 10 files, 161 tests passed.
- Coverage (module, excluding tests): services 98.65% stmts / 95.3% branches; repositories 100%; routes 98.5%; overall file set 87.6% (UI .tsx is not unit-tested and `ui/*` is excluded from the figures that matter for the 80% service target).
- `npx eslint src/modules/billing database/seeds/steps/bil-seed.ts`: 0 errors, 7 warnings (complexity/max-lines on JSX-heavy UI components `ServiceForm`, `CataloguePanel`, `InvoiceActions`, `InvoiceEditor`, `InvoicePrint`, and the test `CreateHarness` function length).
- `npx tsc --noEmit -p .`: no errors in billing files.
- `npx depcruise src/modules/billing --config .dependency-cruiser.cjs`: no violations.
- `npx vitest run src/app`: 2 failures that are not BIL (tests assume PAT `/patients/_status` skeleton and AUT login 501; PAT and AUT are now real). BIL loads in the full application.

## Key decisions / deviations
1. **Idempotency keys are in memory (24 h)**: approved schema has no column; adding one needs a schema-sync change (specs). Restart forgets keys; the overpayment check still protects. The UI api client cannot send custom headers, so the UI relies on disabling the submit button.
2. **Receipt number** is derived from the payment id (`RCT-` + 8 hex); no column exists.
3. **System owner of auto-drafts**: `VisitCompleted` has no user and `invoices.created_by` is NOT NULL FK. `adapters/default-adapters.ts` runs one read-only query on `users` (Admin, else any active user). This is the only foreign-table access in the module.
4. **BR-BIL-02 "signed visit"** is implemented as visit status `completed` (VIS exposes status, not note-signed state). One invoice per visit counts non-void invoices only, so a voided invoice can be re-created.
5. **Void** follows the API spec/matrix (`invoices.void` = Admin and BillingClerk, only when no payments); BR-BIL-07 says Admin only. Flagged for the reviewer.
6. Tax rate is snapshotted per invoice at creation; draft changes keep that rate. Rounding is half-up (the component design says banker's; BR-BIL-03 and AC-BIL-003-1 say half-up, which I followed).
7. Refund-approver-equals-requester returns 403 `SEPARATION_OF_DUTIES`. A requested refund reserves its amount until decided.
8. Seeds: 10 SAMPLE services (3 codes match `testdata/data.json`), placeholder prices, source note `BIL_SEED_SOURCE`; two sample invoices only when completed visits exist (else a warning). Seed reads `visits`/`users` directly (seed code, order 80).
9. No PHI is stored by BIL (no `_enc` columns), so there is no encryption test; a test asserts no `_enc` or card columns. Patient name is fetched from PAT on read only (audited by PAT) and never put in audit summaries.

## Defects found
None open in BIL. During build: the first PAN window scan flagged ~10% of random 16-digit strings (every 13-digit window tested); fixed to test whole 13-19 digit runs (test added).

## Needs from others
- **Kernel/specs**: a `payments.idempotency_key` column (migration plus `specs/database-schema.sql`/ERD) to persist keys; a system-user port or `completedBy` on `VisitCompleted`; `api.Post` support for extra headers (Idempotency-Key).
- **VIS**: confirm `GetVisitSummaryForBilling.status === 'completed'` implies a signed note (BR-BIL-02).
- **UI shell**: invoice-by-visit entry needs a visit/patient picker; the new-invoice dialog takes a raw ID (BIL has no patient search of its own).
- **QA**: data.json keys `invoices.*`, `messages.*` for billing are not wired into these module tests (they use inline values for unit speed); integration tests in `src/app/tests` should reuse data.json.

## Open questions
CQ-019 (tax rate/basis) keeps `billing.taxRateBp` at 0. Who may void (Admin only per BR-BIL-07 vs Admin+Clerk per matrix)? Should auto-created draft shells be visible to all billing users? Axe/Playwright checks of the billing UI are still to do.
