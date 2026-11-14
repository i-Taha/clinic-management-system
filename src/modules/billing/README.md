# Billing & Invoicing (BIL)

Status: SKELETON (Sprint 0). Layer 5.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/services`, `/invoices`, `/payments`, `/refunds`
- Permissions: `billing.read`, `catalogue.manage`, `invoices.create`, `invoices.issue`, `invoices.void`, `payments.record`, `refunds.request`, `refunds.approve`, `billing.print`
- Events emitted: InvoiceIssued, InvoiceVoided, PaymentRecorded, RefundApproved; consumed: VisitCompleted
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (BIL)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
