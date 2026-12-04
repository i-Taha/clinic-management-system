# Test Cases - Inventory / Pharmacy (M7)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-INV-001 - Manage inventory items

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-INV-001 | US-INV-001 / FR-INV-001 | Add an inventory item | Pos | P1 | inventory.items[0] | Pharmacist adds item | Item listed | UI+API | Passed (E2E 2026-12-04) |
| TC-INV-002 | US-INV-001 / FR-INV-001 | Duplicate SKU rejected | Neg | P1 | inventory.items[0] | Add twice | messages.inventory.duplicateSku | API | Passed (E2E 2026-12-04) |
| TC-INV-003 | US-INV-001 / FR-INV-001 | Reorder level 0 accepted, negative rejected | Bnd | P2 | boundaries.reorderLevel | Submit | As described | API | Passed (E2E 2026-12-04) |
| TC-INV-019 | US-INV-001 / FR-INV-001 | Deactivated item cannot be prescribed and history is kept | Pos | P2 | inventory.items[0] ; drugs[0] | Deactivate the item; try to prescribe it; open its history | Cannot be prescribed; history kept | UI+API | Passed (E2E 2026-12-04) |

### US-INV-002 - Batches and expiry

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-INV-004 | US-INV-002 / FR-INV-002 | Receive a batch with lot and expiry | Pos | P1 | inventory.batches[0] | Add batch | Batch visible with expiry | UI | Passed (E2E 2026-12-04) |
| TC-INV-005 | US-INV-002 / FR-INV-002 | Past expiry date rejected on receipt | Neg | P1 | inventory.batchesExpired | Submit | messages.inventory.expiredBatch | API | Passed (E2E 2026-12-04) |
| TC-INV-006 | US-INV-002 / FR-INV-002 | Expiry today is treated as expired | Bnd | P1 | boundaries.expiryToday | Dispense from it | Blocked | API+Unit | Passed (unit 2026-12-04) |

### US-INV-003 - Stock in and adjustment with reason

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-INV-007 | US-INV-003 / FR-INV-003 | Stock-in increases quantity | Pos | P1 | inventory.batches[0] | Add stock | Quantity and movement recorded | API | Passed (E2E 2026-12-04) |
| TC-INV-008 | US-INV-003 / FR-INV-003 | Adjustment requires a reason | Pos | P1 | inventory.adjustment | Adjust with reason | Movement recorded with reason | UI+API | Passed (E2E 2026-12-04) |
| TC-INV-009 | US-INV-003 / FR-INV-003 | Adjustment without reason or below zero rejected | Neg | P1 | inventory.adjustmentInvalid | Submit | messages.inventory.adjustInvalid | API | Passed (E2E 2026-12-04) |

### US-INV-004 - Dispense against prescription

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-INV-010 | US-INV-004 / FR-INV-004 | Dispense against a prescription decrements stock (FEFO) | Pos | P1 | prescriptions.valid ; inventory.batches[0..1] | Pharmacist dispenses | Earliest-expiry batch used; movement DISPENSE recorded | UI+API | Passed (E2E 2026-12-04) |
| TC-INV-011 | US-INV-004 / FR-INV-004 | Expired batch cannot be dispensed (G-10) | Neg | P1 | inventory.batchesExpired | Try dispense | Blocked messages.inventory.expiredBlocked | UI+API | Passed (E2E 2026-12-04) |
| TC-INV-012 | US-INV-004 / FR-INV-004 | Insufficient stock rejected | Neg | P1 | inventory.batches[0] | Dispense more than available | messages.inventory.insufficient | API | Passed (E2E 2026-12-04) |
| TC-INV-013 | US-INV-004 / FR-INV-004 | Dispense without prescription rejected | Neg | P1 | - | Try | messages.inventory.noPrescription | API | Passed (unit 2026-12-04) |
| TC-INV-014 | US-INV-004 / FR-INV-004 | Dispense exact remaining quantity leaves 0 | Bnd | P1 | inventory.batches[0] | Dispense all | Quantity 0; not negative | API | Passed (unit 2026-12-04) |
| TC-INV-015 | US-INV-004 / FR-INV-004 | Two parallel dispenses cannot oversell | Sec | P2 | inventory.batches[0] | Parallel requests | Total dispensed never exceeds stock | API | Passed (unit 2026-12-04) |
| TC-INV-020 | US-INV-004 / FR-INV-004 | Controlled-flagged item cannot be dispensed | Neg | P1 | controlled-flagged inventory item (data.json checks.controlledItemName) | Try to dispense the item | Dispensing blocked | API | Passed (E2E 2026-12-04) |

### US-INV-005 - Low-stock and near-expiry alerts

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-INV-016 | US-INV-005 / FR-INV-005 | Low-stock alert appears at or below reorder level | Pos | P2 | inventory.items[0] | Reduce stock to reorder level | Alert shown on dashboard | UI | Passed (E2E 2026-12-04) |
| TC-INV-017 | US-INV-005 / FR-INV-005 | Near-expiry alert within configured days | Pos | P2 | inventory.batchesNearExpiry | Open alerts | Batch listed | UI | Passed (E2E 2026-12-04) |
| TC-INV-018 | US-INV-005 / FR-INV-005 | No alert when above thresholds | Neg | P2 | inventory.batches[1] | Open alerts | Not listed | UI | Passed (unit 2026-12-04) |
