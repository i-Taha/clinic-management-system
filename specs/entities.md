# Entity Catalogue

Status: DRAFT v0.1 · Gate 4. Columns are authoritative in `database-schema.sql`; this file gives meaning. Classes C1–C4 per `data-model.md` §2. Entity count: 39 tables (37 domain + 2 shared-kernel).

| # | Entity (table) | Owner | Purpose | Key attributes / notes | Class |
|---|----------------|-------|---------|------------------------|-------|
| 1 | schema_migrations | Shared | Applied migrations per module, with checksum | module+version PK | C4 |
| 2 | counters | Shared | Gap-free-ish sequences (MRN, invoice no., daily queue) | name PK, value | C4 |
| 3 | roles | AUT | The 6 roles | id (`admin`…`pharmacist`) | C4 |
| 4 | permissions | AUT | Permission catalogue `<module>.<action>` | id PK | C4 |
| 5 | role_permissions | AUT | Role ↔ permission grants | composite PK | C4 |
| 6 | users | AUT | Login accounts | username, role_id, password_hash (PBKDF2-SHA256), lockout fields, must_change_password | C4 |
| 7 | staff_profiles | AUT | Staff extension; doctor flag, specialty, license placeholder | user_id UNIQUE; `is_doctor` | C4 |
| 8 | sessions | AUT | Server-side sessions | token_hash (SHA-256 of cookie token), csrf_token_hash, expiry, revoke reason | C4 |
| 9 | break_glass_events | AUT | Emergency access records and review | reason ≥15 chars, reviewed_by/outcome | C4 (reason PHI-free by rule) |
| 10 | audit_log | AUD | Append-only HMAC-chained audit trail | seq, prev_hash, row_hash, outcome, PHI-free summary | C4 |
| 11 | patients | PAT | Patient master record | mrn, encrypted identity/contact, blind indexes, is_active | C1 |
| 12 | patient_allergies | PAT | Allergy list | allergen_enc, severity, status | C2 |
| 13 | patient_conditions | PAT | Chronic conditions | condition_enc, onset_year | C2 |
| 14 | patient_consents | PAT | Privacy-notice/treatment/data-sharing acknowledgments | type, document_version, method, revoked_at | C4 |
| 15 | patient_change_history | PAT | Field-level demographic change trail | field_name, old/new encrypted | C1 |
| 16 | doctor_schedules | APT | Weekly availability templates | weekday, start/end, slot_minutes, effective range | C4 |
| 17 | doctor_time_off | APT | Leave/blocked time | starts_at/ends_at | C4 |
| 18 | appointments | APT | Appointments and walk-ins | status flow, queue_date/number, reschedule link, partial unique slot index | C3 (+reason_enc C2) |
| 19 | icd10_codes | VIS | Local approved ICD-10 subset | code PK, source citation | C4 |
| 20 | visits | VIS | Clinical encounter | one per appointment (optional), SOAP fields encrypted | C2/C3 |
| 21 | visit_vitals | VIS | Vital sign sets | integer units, range CHECKs | C3 |
| 22 | diagnoses | VIS | ICD-10 diagnoses per visit | one primary max | C3 |
| 23 | clinical_notes | VIS | Notes: draft → signed (immutable) | body_enc, content_mac | C2 |
| 24 | note_addenda | VIS | Immutable corrections to signed notes | reason, body_enc | C2 |
| 25 | prescriptions | RX | Prescription header; printable only | status draft→issued→(partially_)dispensed/cancelled; allergy override reason | C2/C3 |
| 26 | prescription_lines | RX | Drug lines | drug_name, dose, frequency, quantity, dispensed_quantity, optional item_id | C3 |
| 27 | lab_orders | RX | Lab test orders | priority, status | C3 |
| 28 | lab_results | RX | Manual result entry | result_enc, abnormal_flag | C2 |
| 29 | services | BIL | Service/price catalogue | code, price_cents, tax_applicable | C4 |
| 30 | invoices | BIL | Invoice header with totals | status flow, cents, basis-point tax, arithmetic CHECKs | C3 |
| 31 | invoice_lines | BIL | Invoice line items | qty × unit price = line total | C3 |
| 32 | payments | BIL | Cash / simulated card payments | is_simulated flag, no card data | C3 |
| 33 | refunds | BIL | Refund request/approval | separation of duties CHECK | C3 |
| 34 | inventory_items | INV | Medicines and supplies | sku, reorder_level, is_controlled=0 | C4 |
| 35 | inventory_batches | INV | Batch stock with expiry | quantity_on_hand ≥ 0, unique (item,batch) | C4 |
| 36 | stock_movements | INV | Stock ledger | in/out/adjust/dispense, delta ≠ 0, reason required for adjust | C4 |
| 37 | dispensations | INV | Dispensing of a prescription line from a batch | expired-batch trigger; links stock movement | C3 |
| 38 | settings | SET | Key-value configuration | dotted camelCase keys; no secrets | C4 |
| 39 | backups_registry | SET | Backup/restore log | sha256, size, status | C4 |

All entities required by the brief are covered (users, roles, permissions, role_permissions, sessions, audit_log, patients, patient_allergies, patient_consents, patient_change_history, staff_profiles/doctors, doctor_schedules, appointments, visits, visit_vitals, diagnoses, icd10_codes, clinical_notes, note_addenda, prescriptions, prescription_lines, lab_orders, lab_results, services, invoices, invoice_lines, payments, refunds, inventory_items, inventory_batches, stock_movements, dispensations, settings, backups_registry, break_glass_events). Added: `patient_conditions` (US-PAT-005), `doctor_time_off` (US-APT-001), `counters`, `schema_migrations`.

## Lifecycle state machines (valid values = DDL CHECKs)
- **appointment.status:** scheduled → checked_in → in_consultation → completed; scheduled/checked_in → cancelled; scheduled → no_show. Walk-ins start at checked_in.
- **visit.status:** open → completed. **clinical_note.status:** draft → signed (terminal; changes only via addendum).
- **prescription.status:** draft → issued → partially_dispensed → dispensed; draft/issued → cancelled.
- **invoice.status:** draft → issued → partially_paid → paid; draft/issued → void (paid invoices are corrected only by approved refund).
- **refund.status:** requested → approved | rejected. **lab_order.status:** ordered → resulted | cancelled.
