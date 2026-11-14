# Inventory / Pharmacy (INV)

Status: implemented (stories US-INV-001..005). Layer 3. See `planning/module-reports/INV.md` for evidence.

- Public interface: `index.ts` exports `manifest`, `CreateModule(ctx)`, `SearchCatalogue(query, limit?)`, `GetItem(id)`, `GetAvailableQuantity(itemId)` (the last three work after `CreateModule` ran; `CreateModule` also returns them as `api`).
- API prefixes: `/inventory`, `/dispensations`
- Permissions: `inventory.read`, `inventory.manage`, `inventory.dispense`
- Events emitted: `DispensationRecorded`, `StockLow`, `StockNearExpiry`; consumed: `PrescriptionIssued` (drops the cached dispense worklist)
- Ports used: `audit` (inside the write transaction), `settings` (`inventory.nearExpiryDays`, default 30), `prescriptionReader`, `prescriptionDispenseCallback`
- Folders: `routes/` `service/` `repository/` `validation/` `types/` `events/` `ui/` `tests/`

## Rules implemented
- BR-INV-01 stock never negative (DB `CHECK` plus guarded `UPDATE`); BR-INV-02 expiry today or earlier = expired (cannot be received or dispensed), FEFO picking; BR-INV-03 dispensing needs a prescription line; BR-INV-04 adjustments need a reason and go to the append-only ledger; BR-INV-05 configurable near-expiry window; BR-INV-06 controlled items refused; BR-INV-07 dispensed quantity cannot exceed what is still prescribed.
- Dispense = one transaction (batch decrement + `stock_movements` + `dispensations` + RX callback + audit). The DB trigger `trg_dispense_block_expired` is a second line of defence (G-10).
- Idempotency: `Idempotency-Key` header (or `idempotencyKey` in the body). The dispensation id is derived from user + key + split index, so a replay returns the earlier result (HTTP 200) and changes nothing.

## Assumptions (flagged, see report)
- Reorder level 0 means "no low-stock alert for this item". Low stock = available (non-expired) quantity <= reorder level.
- The worklist needs `ListIssuedLinesForDispense()` on the prescription port (optional extension, see `types/inventory-types.ts`); without it the UI shows an empty state.
- Seed data (`database/seeds/steps/inv-seed.ts`) is a synthetic sample, not a clinical reference: name and unit only.
