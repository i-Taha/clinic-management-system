# Billing & Invoicing (BIL)

Status: implemented (Sprint 4 module build). Layer 5. Stories US-BIL-001..007.

- Public interface: `index.ts` only - `CreateModule(ctx)`, `manifest`, `GetInvoiceSummary(invoiceId)`, `ListOutstanding()`
- API prefixes: `/services`, `/invoices`, `/payments`, `/refunds`
- Permissions: `billing.read`, `catalogue.manage`, `invoices.create`, `invoices.issue`, `invoices.void`, `payments.record`, `refunds.request`, `refunds.approve`, `billing.print`
- Events emitted: `InvoiceIssued`, `InvoiceVoided`, `PaymentRecorded`, `RefundApproved` (IDs only); consumed: `VisitCompleted` (creates a DRAFT invoice shell, idempotent by visit id)
- Uses: VIS `GetVisitSummaryForBilling`, PAT `PatientExists` / `GetPatientDisplayName`, SET via `SettingsReaderPort`, AUD via `AuditPort`

## Money rules
- Integer cents everywhere (G-29); tax in basis points. `service/tax-calculator.ts` is pure.
- Rounding: half-up to the cent. Tax is applied after the discount, to taxable lines only; the discount is spread proportionally.
- `billing.taxRateBp` (default 0, CQ-019 open) is copied onto each invoice at creation; changing the setting affects only new invoices.
- `billing.maxDiscountPercent` (default 100) limits discounts; a discount can never exceed the subtotal (BR-BIL-04).
- Invoice states: draft, issued, partially_paid, paid, void. Issued invoices are immutable; only voiding (no payments) is possible.

## Card payments are SIMULATED (G-34)
`PaymentTerminalPort` is implemented only by `SimulatedCardTerminal`: `SIM-APPROVE[-x]` approves, `SIM-DECLINE[-x]` declines. No card data is accepted or stored; free-text fields are scanned for Luhn-valid 13-19 digit sequences and rejected (`service/pan-guard.ts`). The UI and printouts show a SIMULATED badge.

## Known limits
- Idempotency keys (`Idempotency-Key` header) are kept in memory for 24 h (the approved schema has no column for them).
- Draft invoices from `VisitCompleted` are owned by the Admin account (kernel has no system-user port).
- Seeds: 10 SAMPLE services with placeholder prices (no real price list or billing codes) and, if completed visits exist, two sample invoices.

Folders: routes/ service/ repository/ validation/ types/ events/ adapters/ ui/ tests/. Rules: see `src/modules/README.md`.
