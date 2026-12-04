# Test Cases - Billing & Invoicing (M6)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-BIL-001 - Service and price catalogue

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-BIL-001 | US-BIL-001 / FR-BIL-001 | Add a service with price | Pos | P1 | services[0] | Admin adds service | Service listed; price in cents stored | UI+API | Passed (E2E 2026-12-04) |
| TC-BIL-002 | US-BIL-001 / FR-BIL-001 | Negative price rejected | Neg | P1 | servicesInvalid[label=negativePrice] | Submit | messages.validation.price | API | Passed (E2E 2026-12-04) |
| TC-BIL-003 | US-BIL-001 / FR-BIL-001 | Price 0 and max accepted, max+1 rejected | Bnd | P2 | boundaries.priceCents | Submit | As described | API | Passed (unit 2026-12-04) |
| TC-BIL-004 | US-BIL-001 / FR-BIL-001 | Duplicate service code rejected | Neg | P2 | services[0] | Add twice | messages.service.duplicate | API | Passed (E2E 2026-12-04) |
| TC-BIL-005 | US-BIL-001 / FR-BIL-001 | Nurse cannot change prices | Neg | P2 | users.nurse | Call endpoint | 403 | API | Passed (unit 2026-12-04) |
| TC-BIL-026 | US-BIL-001 / FR-BIL-001 | Deactivating a used service leaves past invoices unchanged | Pos | P2 | services[0] ; invoices.fromVisit | Create an invoice with the service; deactivate the service; reopen the invoice | Past invoice lines and totals unchanged | UI+API | Passed (unit 2026-12-04) |

### US-BIL-002 - Create invoice from visit

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-BIL-006 | US-BIL-002 / FR-BIL-002 | Create invoice from a completed visit | Pos | P1 | invoices.fromVisit | Billing clerk creates invoice | Lines from services; status Draft/Open; totals correct | UI+API | Passed (E2E 2026-12-04) |
| TC-BIL-007 | US-BIL-002 / FR-BIL-002 | Invoice for an open visit blocked | Neg | P1 | - | Try create | messages.invoice.visitNotCompleted | API | Passed (unit 2026-12-04) |
| TC-BIL-008 | US-BIL-002 / FR-BIL-002 | Second invoice for the same visit blocked | Neg | P1 | invoices.fromVisit | Create again | messages.invoice.duplicate | API | Passed (E2E 2026-12-04) |
| TC-BIL-009 | US-BIL-002 / FR-BIL-002 | VisitCompleted event creates a draft invoice automatically (if enabled) | Pos | P2 | - | Complete visit | Draft invoice exists; billing works if visits module degraded | API | Passed (E2E 2026-12-04) |
| TC-BIL-027 | US-BIL-002 / FR-BIL-002 | Issued invoice cannot be edited; void rights follow owner decision DEC-10 (spec conflict) | Neg | P1 | invoices.fromVisit ; users.billingClerk ; users.admin | Issue the invoice; attempt edit; void as Billing Clerk (E2E, Draft); void as Admin (unit) | Edit rejected (verified). Void role: BR-BIL-07 says Admin only, but the API specification (invoices.void, roles A,B) and the built behaviour allow Admin and Billing Clerk (CHG-012). SPEC CONFLICT: the Admin-only expectation is NOT verified and the tests currently show the opposite for a clerk on a Draft; open owner decision DEC-10 (planning/owner-signoff-sheet.md). If the owner chooses Admin only, change the code and add a clerk-void 403 test | UI+API | Passed in part (spec conflict, DEC-10 pending) |

### US-BIL-003 - Discounts and tax

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-BIL-010 | US-BIL-003 / FR-BIL-003 | Tax calculated from configured rate | Pos | P1 | invoices.taxCase | Create invoice with lines | Tax = rounded cents per rule BR-BIL | Unit+API | Passed (unit 2026-12-04) |
| TC-BIL-011 | US-BIL-003 / FR-BIL-003 | Discount 0% and 100% accepted, above subtotal rejected | Bnd | P1 | boundaries.discount | Apply | As described; total never negative | Unit+API | Passed (unit 2026-12-04) |
| TC-BIL-012 | US-BIL-003 / FR-BIL-003 | Changing tax rate affects only new invoices | Pos | P2 | settings.taxRatePercent | Change rate; create invoice | Old invoices unchanged | API | Passed (unit 2026-12-04) |
| TC-BIL-013 | US-BIL-003 / FR-BIL-003 | Rounding of cents is deterministic | Bnd | P1 | invoices.roundingCase | Calculate | Expected totals in data.json | Unit | Passed (unit 2026-12-04) |
| TC-BIL-028 | US-BIL-003 / FR-BIL-003 | Tax rate 0 adds no tax | Bnd | P2 | settings.taxRatePercent set to 0 ; invoices.taxCase | Set tax rate 0; total an invoice | No tax added to the total | API | Passed in part (tax function tested, settings and invoice path not) |

### US-BIL-004 - Record payment (cash / simulated card)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-BIL-014 | US-BIL-004 / FR-BIL-004 | Record cash payment | Pos | P1 | payments.cash | Pay full amount | Invoice Paid; receipt available | UI+API | Passed (E2E 2026-12-04) |
| TC-BIL-015 | US-BIL-004 / FR-BIL-004 | Simulated card payment is labelled SIMULATED and stores no card data | Pos | P1 | payments.simulatedCard | Pay by card | SIMULATED label shown; DB has no PAN/CVV fields | UI+API | Passed (E2E 2026-12-04) |
| TC-BIL-016 | US-BIL-004 / FR-BIL-004 | Overpayment rejected | Neg | P1 | payments.overpay | Pay more than balance | messages.payment.exceedsBalance | API | Passed (E2E 2026-12-04) |
| TC-BIL-017 | US-BIL-004 / FR-BIL-004 | Zero or negative amount rejected | Neg | P1 | payments.zero | Submit | messages.validation.amount | API | Passed (E2E 2026-12-04) |
| TC-BIL-029 | US-BIL-004 / FR-BIL-004 | Simulated decline leaves the balance unchanged | Neg | P2 | payments.simulatedCard (decline variant) | Submit a simulated card payment that is declined | Balance unchanged; clear message shown | UI+API | Passed (E2E 2026-12-04) |

### US-BIL-005 - Partial payments and outstanding balance

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-BIL-018 | US-BIL-005 / FR-BIL-005 | Partial payment leaves outstanding balance | Pos | P1 | payments.partial | Pay part | Status Partially paid; balance correct | UI+API | Passed (E2E 2026-12-04) |
| TC-BIL-019 | US-BIL-005 / FR-BIL-005 | Final payment closes invoice | Pos | P1 | payments.partial | Pay remaining | Status Paid; balance 0 | API | Passed (E2E 2026-12-04) |
| TC-BIL-020 | US-BIL-005 / FR-BIL-005 | Payment equal to balance accepted | Bnd | P1 | payments.exact | Pay exact | Accepted | API | Passed (unit 2026-12-04) |
| TC-BIL-030 | US-BIL-005 / FR-BIL-005 | Outstanding list shows invoices with balance amounts | Pos | P2 | payments.partial ; seedExpectations.outstanding | Open the outstanding list | Invoices with open balances are listed with their balance amounts. Note: related report case TC-RPT-006 | UI+API | Passed (unit 2026-12-04) |

### US-BIL-006 - Refund with reason and approval

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-BIL-021 | US-BIL-006 / FR-BIL-006 | Refund needs reason and admin approval | Pos | P2 | payments.refund ; users.admin | Request refund as clerk; approve as admin | Refund recorded; invoice balance updated; audited | UI+API | Passed (E2E 2026-12-04) |
| TC-BIL-022 | US-BIL-006 / FR-BIL-006 | Refund above paid amount rejected | Neg | P2 | payments.refundTooHigh | Submit | messages.refund.exceedsPaid | API | Passed (E2E 2026-12-04) |
| TC-BIL-023 | US-BIL-006 / FR-BIL-006 | Clerk cannot approve own refund | Neg | P2 | users.billingClerk | Try approve | 403 | API | Passed (E2E 2026-12-04) |

### US-BIL-007 - Print invoice and receipt

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-BIL-024 | US-BIL-007 / FR-BIL-007 | Print invoice and receipt | Pos | P2 | invoices.fromVisit | Open print view | Clinic profile, lines, tax, total, payments present | UI | Passed (E2E 2026-12-04) |
| TC-BIL-025 | US-BIL-007 / FR-BIL-007 | Unknown invoice id gives not-found | Neg | P2 | - | Open random id | 404 page; no data leak | UI+API | Passed (unit 2026-12-04) |
| TC-BIL-031 | US-BIL-007 / FR-BIL-007 | Draft invoice prints with a DRAFT mark | Pos | P2 | invoices.fromVisit (status Draft) | Choose print on a Draft invoice | DRAFT mark shown | UI | Passed (E2E 2026-12-04) |
