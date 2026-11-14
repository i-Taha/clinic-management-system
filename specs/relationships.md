# Relationships and Referential Integrity

Status: DRAFT v0.1 · Gate 4. See `erd.mmd` for the diagram.

## 1. Relationship catalogue (parent 1 → child N)

| # | Parent | Child | Cardinality | FK column | ON DELETE | Meaning |
|---|--------|-------|-------------|-----------|-----------|---------|
| 1 | roles | users | 1:N | users.role_id | RESTRICT | A user has exactly one role |
| 2 | roles / permissions | role_permissions | N:M via table | role_id, permission_id | RESTRICT | Role grants |
| 3 | users | staff_profiles | 1:0..1 | staff_profiles.user_id (UNIQUE) | RESTRICT | Staff extension |
| 4 | users | sessions | 1:N | sessions.user_id | RESTRICT | Active/past sessions |
| 5 | users, patients | break_glass_events | 1:N each | user_id, patient_id | RESTRICT | Emergency access |
| 6 | patients | patient_allergies / patient_conditions / patient_consents / patient_change_history | 1:N | patient_id | RESTRICT | Patient sub-records |
| 7 | staff_profiles | doctor_schedules / doctor_time_off | 1:N | doctor_id | RESTRICT | Doctor availability |
| 8 | patients, staff_profiles | appointments | 1:N each | patient_id, doctor_id | RESTRICT | Booking |
| 9 | appointments | appointments | 1:N (self) | rescheduled_from_id | RESTRICT | Reschedule chain |
| 10 | appointments | visits | 1:0..1 | visits.appointment_id (UNIQUE) | RESTRICT | Visit may follow an appointment |
| 11 | patients, staff_profiles | visits | 1:N each | patient_id, doctor_id | RESTRICT | Encounter |
| 12 | visits | visit_vitals / diagnoses / clinical_notes | 1:N | visit_id | RESTRICT | Visit content |
| 13 | icd10_codes | diagnoses | 1:N | icd10_code | RESTRICT | Classification |
| 14 | clinical_notes | note_addenda | 1:N | note_id | RESTRICT | Amendments |
| 15 | visits, patients, staff_profiles | prescriptions | 1:N each | visit_id, patient_id, doctor_id | RESTRICT | Prescribing |
| 16 | prescriptions | prescription_lines | 1:1..N | prescription_id | RESTRICT | Lines |
| 17 | inventory_items | prescription_lines | 1:N (optional) | item_id | RESTRICT | Link to stocked drug |
| 18 | visits, patients | lab_orders | 1:N | visit_id, patient_id | RESTRICT | Lab ordering |
| 19 | lab_orders | lab_results | 1:0..1 | lab_order_id (UNIQUE) | RESTRICT | Result |
| 20 | inventory_items | inventory_batches / stock_movements | 1:N | item_id | RESTRICT | Stock |
| 21 | inventory_batches | stock_movements / dispensations | 1:N | batch_id | RESTRICT | Batch ledger |
| 22 | prescription_lines | dispensations | 1:N | prescription_line_id | RESTRICT | Partial dispensing allowed |
| 23 | stock_movements | dispensations | 1:0..1 | stock_movement_id (UNIQUE) | RESTRICT | Ledger entry per dispense |
| 24 | patients, visits | invoices | 1:N each (visit optional) | patient_id, visit_id | RESTRICT | Billing |
| 25 | invoices | invoice_lines / payments / refunds | 1:N | invoice_id | RESTRICT | Invoice content |
| 26 | services | invoice_lines | 1:N (optional) | service_id | RESTRICT | Priced item |
| 27 | payments | refunds | 1:N | payment_id | RESTRICT | Refund against a payment |
| 28 | users | every created_by/updated_by/…_by column | 1:N | *_by | RESTRICT | Accountability |

`audit_log` deliberately has **no foreign keys** (rows outlive any entity; user/role stored as snapshots).
No `ON DELETE CASCADE` anywhere: deletion of referenced rows is blocked, which together with the no-delete triggers protects clinical, financial and audit history (G-07).

## 2. Cross-module foreign-key register
Master prompt rule: FKs across modules only to documented shared entities. Approved register (reviewed at Gate 4):

| Referencing module (table) | References | Owner of referenced table | Justification |
|----------------------------|------------|---------------------------|---------------|
| All modules (`*_by`) | users | AUT | Accountability |
| APT, VIS, RX (`doctor_id`) | staff_profiles | AUT | Doctor identity |
| AUT (`break_glass_events`), APT, VIS, RX, BIL, PAT sub-tables | patients | PAT | Core shared entity |
| VIS (`visits.appointment_id`) | appointments | APT | One-to-one link, integrity of care episode |
| RX (`prescriptions.visit_id`, `lab_orders.visit_id`), BIL (`invoices.visit_id`) | visits | VIS | Clinical context |
| RX (`prescription_lines.item_id`) | inventory_items | INV | Optional link to stock item |
| INV (`dispensations.prescription_line_id`) | prescription_lines | RX | Dispensing evidence |

Rules: (1) a referencing module **never reads or writes** the referenced table directly — only via the owner's public interface (or an injected port, `architecture.md` §5); the FK exists solely for database integrity. (2) Any new cross-module FK needs an ADR note and an update to this register. (3) `dependency-cruiser` + schema-sync tests enforce the register (TC-ISO series).

## 3. Integrity guarantees summary
Enforced by DB: PK/UK/FK, CHECK enumerations and ranges, partial unique indexes (slots, primary diagnosis), triggers (immutability, no delete, append-only, expired stock). Enforced by services in one transaction: overlap detection, stock decrement with ledger row, invoice totals recomputation, audit row insertion. If a transaction fails nothing is written (all-or-nothing), including its audit row for successful operations; failed/denied attempts are audited in a separate transaction.
