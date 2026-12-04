# Module report - M7 INV (Inventory / Pharmacy)

Developer agent report. Date 2026-11-14. Scope: `src/modules/inventory`, `database/seeds/steps/inv-seed.ts`, this report. No other files edited (the `inv-seed` registration in `steps/index.ts` already existed).

## Story status

| Story | Status | Evidence (tests in `src/modules/inventory/tests/`) |
|-------|--------|------------------------------------------------------|
| US-INV-001 Manage items | Done | `item-service.test.ts` (create + audit, duplicate SKU 409, duplicate name+unit case-insensitive, controlled refused, reorder level 0/negative/fraction, update, deactivate keeps history and hides from catalogue, filters/pagination, SearchCatalogue); `inventory-api.test.ts` (items API) |
| US-INV-002 Batches and expiry | Done | `stock-service.test.ts` (receive creates batch + movement + audit; expiry in past and today rejected; tomorrow accepted; top-up of same batch; expiry mismatch 409; inactive item); API test for batches |
| US-INV-003 Stock in / adjustment with reason | Done | `stock-service.test.ts` (reason mandatory, negative result rejected with no trace, exact write-down to 0, expired write-off, ledger filters, DB rejects adjust without reason); API test |
| US-INV-004 Dispense against prescription | Done (against fakes) | `dispense-service.test.ts` (FEFO, split across batches, exact remaining = 0, missing line, bad status, BR-INV-07, expired/insufficient 409 with failure audit, DB trigger backstop, full rollback when the RX callback throws, no oversell, idempotent replay incl. split, key reuse 409); `inventory-api.test.ts`. RX is not built, so `PrescriptionReaderPort`/callback are fakes; the integration pass must re-run against real RX |
| US-INV-005 Alerts | Done | `alert-worklist.test.ts` (at/above reorder level, expired not counted, 30-day window boundary 30/31, expired list, empty state, setting override and invalid fallback to 30, settings port failure, events once and re-fire after clearing); API test |
| PrescriptionIssued consumer / worklist | Done (needs RX extension to list) | `alert-worklist.test.ts` (unavailable empty state, lines with stock, cache + event refresh) |

## Endpoints (mounted under `/api/v1`)
| Method | Path | Permission |
|--------|------|-----------|
| GET, POST | `/inventory/items` | inventory.read / inventory.manage |
| GET, PATCH | `/inventory/items/:id` | inventory.read / inventory.manage (GET :id is an addition to the spec) |
| GET, POST | `/inventory/items/:id/batches` | inventory.read / inventory.manage |
| POST | `/inventory/stock/adjust` | inventory.manage |
| GET | `/inventory/movements` | inventory.read |
| GET | `/inventory/alerts` | inventory.read |
| GET | `/dispensations/worklist` | inventory.dispense (addition) |
| POST | `/dispensations` | inventory.dispense (201, or 200 on idempotent replay) |

Error codes used: VALIDATION_FAILED 400, NOT_FOUND 404, DUPLICATE_SKU / DUPLICATE_ITEM / BATCH_EXPIRY_MISMATCH / EXPIRED_STOCK / INSUFFICIENT_STOCK / INVALID_STATE / IDEMPOTENCY_KEY_REUSED 409, BUSINESS_RULE_VIOLATION 422 (BR-INV-01, -03, -06, -07, -08).

## Permissions, events, ports
- Permissions: inventory.read, inventory.manage, inventory.dispense (RBAC test per route: 401 without session, 403 + `rbac.denied` audit for a role without it; `FindUnauthorizedRoutes` returns `[]`; doctor can only read).
- Emitted: `DispensationRecorded` (after commit, per dispensation row), `StockLow`, `StockNearExpiry` (IDs only; once per condition per process, again after the condition clears; triggered after stock changes/dispense and when `GET /inventory/alerts` is read). Consumed: `PrescriptionIssued` (invalidates the worklist cache; idempotent).
- Ports: audit (written inside the transaction with `db`; blocked dispenses audited as `failure` after rollback; worklist reads audited), settings (`inventory.nearExpiryDays`), prescriptionReader, prescriptionDispenseCallback (same transaction).
- Public interface (`index.ts`): `SearchCatalogue(query, limit?)`, `GetItem(id)`, `GetAvailableQuantity(itemId)`; contract test `inventory-contract.test.ts`.

## Files created / changed
- `src/modules/inventory/`: `index.ts` (rewritten), `README.md`, `module.manifest.json` (unchanged), `types/inventory-types.ts`, `repository/` (item, batch, stock-movement, dispensation), `validation/` (item-schemas, stock-schemas), `service/` (inventory-deps, item, batch, stock, dispense, alert, worklist, build-services), `events/inventory-subscriptions.ts`, `routes/` (route-support, item, stock, dispensation, alert), `ui/` (module-ui, inventory-page, items-panel, items-columns, item-form, batches-panel, stock-dialog, worklist-panel, alerts-panel, inventory-api, use-load, form-errors, inventory.css), `tests/` (8 test files + `test-harness.ts`).
- `database/seeds/steps/inv-seed.ts`: 25 items (14 medicines with generic names, 11 supplies), all named `SAMPLE ...`, SKU `SAMPLE-nnn`, lots `SAMPLE-LOT-nnn`, opening-stock movements carry the reason "synthetic sample, not clinical reference". Includes one expired batch (Cetirizine lot 005), one near-expiry batch (Omeprazole lot 008, +12 days) and one low-stock item (Salbutamol inhaler: 4 on hand, reorder level 10). Name and unit only; no strengths, doses or indications; no controlled items. Idempotent (keyed by SKU / lot; never overwrites quantities); skips with a warning when no user exists (AUT seed must run first; uses `pharmacist1`, else the oldest user).
- No migration added or changed (schema-sync unaffected by INV).

## Commands run (real results)
- `npx vitest run src/modules/inventory`: 8 files, 108 tests passed (107 before the last test was added; final run with `src/shared/db` included showed 116 passed, 2 failed, see Defects).
- Coverage (`--coverage` limited to the module, excluding tests and ui): statements 98.5 %, branches 93.2 %, functions 100 %, lines 99.29 % (services all >= 96 % statements).
- `npx eslint src/modules/inventory database/seeds/steps/inv-seed.ts`: 0 errors, 3 warnings (max-lines-per-function: `CreateHarness` test helper 111 lines, `StockDialog` 70, `ItemForm` 61).
- `npx tsc --noEmit -p .`: no errors in INV files; one error elsewhere: `src/modules/auth/ui/account-page.tsx` cannot find `./emergency-access` (AUT work in progress).
- `npx depcruise src/modules/inventory database/seeds/steps/inv-seed.ts --config .dependency-cruiser.cjs`: no dependency violations (71 modules).
- The UI was type-checked and linted but not rendered in a browser or bundled with Vite (to avoid touching shared build output / port 4173); no Playwright run.

## Defects found
- Not INV: `src/shared/db/tests/schema-sync.test.ts` currently fails (2 tests) because another module added a table `password_history` that is in the migrations but not in `specs/database-schema.sql` / `specs/erd.mmd`. Severity: Medium (CI red), owner AUT/schema owner. INV did not touch migrations or specs.
- INV: none open.

## Deviations from specs and flagged assumptions
1. Idempotency without schema change: `dispensations` has no key column and `specs/database-schema.sql` is off limits. The dispensation id is a deterministic UUID-shaped hash of (user, key, split index); the primary key then enforces idempotency permanently (spec says "stored 24 h"). Same key with a different line/quantity gives 409 IDEMPOTENCY_KEY_REUSED. The key is read from the `Idempotency-Key` header, or from an optional `idempotencyKey` body field because the shared UI `api` client cannot send custom headers.
2. A dispense can split across batches (FEFO) so `POST /dispensations` returns `{ dispensations: [...], totalQuantity, replayed }` (array) rather than one dispensation, because the table allows one batch per row and one movement per row.
3. Near-expiry setting key is `inventory.nearExpiryDays` (as in `specs/data-model.md`), default 30 per assumption A29/BR-INV-05; `data-model.md` lists 60, which conflicts with A29 (documented default 30 used). Invalid values (non-integer, <1, >365) fall back to 30.
4. Reorder level 0 = alerting disabled for that item (ASSUMPTION; not in the specs). Low stock is "at or below" the level (TC-INV-016) although AC-INV-005-1 says "below".
5. "Duplicate name and form" (AC-INV-001-2): the schema has no `form` column, so duplicate = same name + same unit (case-insensitive), plus unique SKU from the DB.
6. Stock cannot be received for an inactive item (BR-INV-08, my own rule, harmless, easy to remove). Dispensing for an item deactivated after prescribing is still allowed.
7. Receiving an existing batch number with the same expiry tops it up; a different expiry is a 409.
8. Controlled flag: the API accepts `isControlled` only to refuse `true` (BR-INV-06 / CQ-011); the DB `CHECK (is_controlled = 0)` already blocks it.
9. G-14: item/batch/ledger data is not PHI, so reads are not audited; all writes, blocked dispenses and worklist reads (which carry prescription/patient IDs) are audited. No encryption test: INV stores no PHI (`_enc` columns absent) and audit summaries contain IDs/field names only (asserted in `dispense-service.test.ts`).
10. Movements list shows `performedBy` as a user id (no cross-module users lookup is allowed).
11. Events StockLow / StockNearExpiry are emitted from stock changes and alert reads (no scheduler exists); dedupe is in memory, so after a restart they can fire once more.

## Needs from others
- RX / kernel: `PrescriptionReaderPort` has only `GetPrescriptionLineForDispense`. The worklist needs a way to list issued lines. INV duck-types an optional method `ListIssuedLinesForDispense(): PrescriptionLineForDispense[]` on the object behind `ctx.ports.prescriptionReader`. Request: add it to `PrescriptionReaderPort` in `src/shared/contracts/prescription-ports.ts` (and the port-registry fallback returning `[]`/"not available") and implement it in RX (`ListIssuedPrescriptions`). Until then the UI shows the "Prescriptions are not available" empty state. Note the registry's forwarding proxy currently only forwards `GetPrescriptionLineForDispense`, so the extra method will not be visible through it until the registry is updated.
- RX: `ApplyDispensedQuantity(lineId, qty, db)` must run on the passed `db`, update `dispensed_quantity` and the prescription status, and must throw on over-dispensing (INV rolls back on throw). RX must set item ids on lines (`itemId`) from `INV.SearchCatalogue` results.
- AUT: permission rows `inventory.read/manage/dispense` seeded per the matrix (pharmacist all three, doctor read); user `pharmacist1` before the INV seed (order 10 < 60).
- SET: seed `inventory.nearExpiryDays` only if the default must differ from 30.
- Shell/integration pass: confirm that module subscriptions typed as `ModuleSubscription` accept the INV handler (INV casts once in `events/inventory-subscriptions.ts` because the shared `ModuleSubscription<ClinicEventName>` default type makes handlers contravariant); consider typing `ModuleSubscription` as a distributive union.
- QA: Playwright journey and re-run of TC-INV-001..018 against the real app; `data.json` keys (`inventory.*`, `messages.inventory.*`) referenced by the test cases were not used by these unit tests (they use generated data); QA should map them.

## Open questions
- Should near-expiry batches (not only expired) block dispensing? Currently only expired (expiry date today or earlier) is blocked, per BR-INV-02.
- Should a prescription line be dispensable after its item was deactivated? (currently yes)
- CQ-011 follow-up: controlled-substance handling stays unsupported.
