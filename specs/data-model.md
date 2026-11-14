# Data Model

Status: DRAFT v0.1 · Gate 4 · Owner: Solution Architect · Reviewers: Security Expert, Reviewer
Related: `database-schema.sql` (authoritative DDL), `erd.mmd`, `entities.md`, `relationships.md`, ADR-002, ADR-003, ADR-010.

## 1. Principles
1. **SQLite, single file**, WAL mode, `foreign_keys=ON`, `synchronous=NORMAL`, `busy_timeout=5000` (ADR-002).
2. **Normalized to 3NF.** Deliberate denormalizations (documented): `invoices.paid_cents/refunded_cents/total_cents` (derived totals, protected by CHECKs and recomputed in service within a transaction), `prescription_lines.dispensed_quantity`, `audit_log.username/role_id` snapshots.
3. **Referential integrity enforced by the database**, never only by code. `ON DELETE` defaults to `NO ACTION` (restrict). No cascading deletes of clinical or financial data.
4. **No hard delete of clinical data (G-07).** Patients are deactivated; notes/addenda/visits/audit are protected by triggers.
5. **Money = integer cents**, tax rate = integer basis points, dates/timestamps ISO-8601 UTC text, IDs = UUID v4 text, human numbers (MRN, invoice no.) from `counters` inside the creating transaction.
6. **Module ownership:** each table belongs to exactly one module; only that module writes it (see section 7).
7. **Encryption-ready from S2:** all PHI text columns are `*_enc` and every PHI repository uses the shared `FieldCipher` (ADR-003). No plaintext PHI column exists in the schema.
8. **Synthetic data only (G-01).**

## 2. Data classification and protection (maps to ADR-003)

| Class | Description | Storage | Examples |
|-------|-------------|---------|----------|
| C1 Direct identifiers & contact | Name, DOB, phone, email, address, emergency contact | **Encrypted** (`*_enc`) + blind index for search | `patients.first_name_enc`, `phone_enc` |
| C2 Clinical free text | Complaints, notes, results, reasons, allergens, conditions | **Encrypted** (`*_enc`) | `clinical_notes.body_enc`, `lab_results.result_enc` |
| C3 Pseudonymous clinical codes/values | ICD-10 codes, vitals, drug/dose/qty, appointment times, amounts | Plain, **linked to people only by UUID** whose identifying fields are C1 (encrypted) | `diagnoses.icd10_code`, `visit_vitals.*`, `prescription_lines.drug_name` |
| C4 Staff/operational | Users, roles, settings, audit summaries (PHI-free by G-06) | Plain (passwords hashed per ADR-005) | `users.*`, `audit_log.summary` |

Accepted risk (documented, ADR-003): C3 values stay queryable so range checks, reports and dispensing remain fast on modest hardware. Because identity is encrypted, C3 alone is pseudonymous, not directly identifying. Whole-disk encryption (BitLocker/Device Encryption) of the host is an **organizational control** that the deployment guide strongly recommends.

Blind indexes: `first_name_bidx`, `last_name_bidx`, `last_name_prefix_bidx` (first 3 chars), `birth_date_bidx`, `phone_bidx` = `HMAC-SHA256(blindKey, normalize(value))`. Normalization: Unicode NFKC, trim, collapse whitespace, lowercase; phone digits only. Supports exact match and 3-character prefix search; duplicates detected on `(first, last, DOB)`; fuzzy/substring search is done after decrypting the candidate set (≤ a few hundred rows) in memory.

## 3. Conventions
Tables and columns `snake_case`, plural table names, FK column `<entity>_id`, audit columns `created_at/by`, `updated_at/by`, booleans `is_*`, enumerations as `TEXT` + `CHECK ... IN (...)` (values listed in the DDL; the API uses the same strings).

## 4. Key constraints and business rules enforced in the database

| Rule | Mechanism |
|------|-----------|
| One active appointment per doctor per start time (BR-APT-01) | Partial unique index `ux_appointments_doctor_slot` |
| One visit per appointment | `visits.appointment_id UNIQUE` |
| Exactly one primary diagnosis per visit at most | Partial unique index `ux_diagnoses_primary` |
| Signed note is immutable; addenda immutable; no deletes (G-08, G-07) | Triggers `trg_notes_signed_immutable`, `trg_notes_no_delete`, `trg_addenda_*` + `CHECK` tying `status='signed'` to `signed_at/by/content_mac` |
| Audit log append-only (G-14) | Triggers `trg_audit_no_update/delete` |
| Expired stock cannot be dispensed (G-10) | Trigger `trg_dispense_block_expired` + `CHECK quantity_on_hand >= 0` |
| Controlled substances unsupported in MVP (CQ-011) | `inventory_items.is_controlled CHECK = 0` |
| Invoice arithmetic integrity | `CHECK total = subtotal - discount + tax`, `discount <= subtotal`, `paid - refunded <= total`, discount requires reason |
| Card data never stored; simulated payments flagged | `payments` has no card columns; `CHECK (method='card_simulated') = (is_simulated=1)` |
| Refund separation of duties | `CHECK decided_by <> requested_by` |
| Plausible vitals (G-11) | `CHECK` ranges on `visit_vitals` (**placeholders**, configurable, need clinical approval per G-12) |
| Break-glass reason mandatory | `CHECK length(reason) >= 15` |

## 5. Indexes (summary)
Search: blind-index columns on `patients`. Scheduling: `(doctor_id,start_at)`, `(patient_id,start_at)`, `(queue_date,status)`. Clinical: `visits(patient_id,started_at)`, `diagnoses(icd10_code)`. Billing: `invoices(patient_id,created_at)`, `invoices(status)`, `payments(received_at)`. Inventory: `inventory_batches(item_id,expiry_date)`, `stock_movements(item_id,occurred_at)`. Audit: `(occurred_at)`, `(user_id,occurred_at)`, `(entity_type,entity_id)`, `(action)`. Full list in the DDL. Target: all list/search endpoints use an index (verified by `EXPLAIN QUERY PLAN` tests in S6, TC-PRF).

## 6. Reference and seed data (database/seeds, synthetic/approved sources only)
- `roles` (6) and `permissions` + `role_permissions` (matrix in `security-design.md`).
- `settings` defaults (section 8), `counters` (`mrn`, `invoice`).
- `icd10_codes`: **local subset** loaded from the publicly available CMS/NCHS ICD-10-CM release; the subset, version and citation are placeholders until the human approves the source (G-12). The AI must not invent codes.
- Demo users (see `docs/credentials.md`), synthetic patients, services, inventory items/batches, schedules.

## 7. Module ownership of tables

| Module | Tables |
|--------|--------|
| Shared kernel | `schema_migrations`, `counters` |
| M1 AUT | `roles`, `permissions`, `role_permissions`, `users`, `staff_profiles`, `password_history`, `sessions`, `break_glass_events` |
| M9 AUD | `audit_log` |
| M2 PAT | `patients`, `patient_allergies`, `patient_conditions`, `patient_consents`, `patient_change_history` |
| M3 APT | `doctor_schedules`, `doctor_time_off`, `appointments` |
| M4 VIS | `icd10_codes`, `visits`, `visit_vitals`, `diagnoses`, `clinical_notes`, `note_addenda` |
| M5 RX | `prescriptions`, `prescription_lines`, `lab_orders`, `lab_results` |
| M6 BIL | `services`, `invoices`, `invoice_lines`, `payments`, `refunds` |
| M7 INV | `inventory_items`, `inventory_batches`, `stock_movements`, `dispensations` |
| M10 SET | `settings`, `backups_registry` |

Migrations live in `database/migrations/<module>/NNN-name.sql`, applied in dependency order by the loader (`AUD → AUT → SET → PAT → APT → VIS → INV → RX → BIL`; RPT has no tables). Each module's migration may reference only tables in the **cross-module FK register** (`relationships.md`). Migrations are forward-only, checksummed in `schema_migrations`, and preceded by an automatic safety backup.

## 8. Settings keys (table `settings`; dotted camelCase)
`clinic.name`, `clinic.phone`, `clinic.address`, `clinic.workingHours` (json), `security.sessionTimeoutMinutes` (15), `security.maxLoginAttempts` (5), `security.lockoutMinutes` (15), `security.passwordMinLength` (12), `security.forcePasswordChangeOnFirstLogin` (false in demo), `security.pbkdf2Iterations` (≥600000), `appointments.defaultSlotMinutes` (15), `appointments.noShowGraceMinutes` (30), `billing.currency` (USD), `billing.taxRateBp` (0 until approved, CQ pending), `billing.maxDiscountPercent`, `retention.yearsAfterLastEncounter` (10), `backup.directory` (`Documents\ClinicBackups`), `backup.retainCount`, `vitals.ranges` (json), `modules.<code>.enabled` (true), `inventory.nearExpiryDays` (60). Secrets are never stored in `settings`.

## 9. Synchronization rule (ERD ↔ SQL ↔ DB)
Test `TC-DB-SYNC`: (a) parse `erd.mmd` and compare tables/columns/PK/FK/UK with `PRAGMA table_info/foreign_key_list/index_list` of a DB built from migrations; (b) compare migrations-built schema with `database-schema.sql` via `sqlite_master` normalized text. CI fails on drift. Any schema change updates DDL, ERD, `entities.md`, `relationships.md`, migration, and `traceability-matrix.md` in the same change.

## 10. Retention and backup of data
Retention is configurable (`retention.yearsAfterLastEncounter`, default 10 years pending the state, CQ-012). The system **never auto-deletes**; an Admin-run, audited "retention review" report lists records past retention for a human decision (US-SET-006). Audit log and HIPAA documentation retained ≥ 6 years (45 CFR 164.316(b)(2)). Backups: ADR-009.
