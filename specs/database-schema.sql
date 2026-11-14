-- =====================================================================
-- Clinic Management System - Reference database schema (SQLite 3.35+)
-- Status: DRAFT v0.1 - pending Gate 4 approval
-- Source of truth for: specs/erd.mmd, specs/data-model.md, specs/entities.md
-- At implementation each module splits its tables into its own migration
-- (database/migrations/<module>/NNN-name.sql). A sync test compares this
-- file, the ERD and the live database (see data-model.md section 9).
--
-- Conventions
--   ids              : TEXT UUID v4
--   timestamps       : TEXT ISO-8601 UTC, e.g. 2026-11-14T09:30:00.000Z
--   dates            : TEXT 'YYYY-MM-DD' ; times: TEXT 'HH:MM'
--   money            : INTEGER cents ; tax rate: INTEGER basis points (825 = 8.25%)
--   booleans         : INTEGER 0/1
--   *_enc columns    : ENCRYPTED PHI. TEXT envelope "v1.<keyId>.<iv>.<tag>.<ciphertext>"
--                      (AES-256-GCM, ADR-003). Never queried directly.
--   *_bidx columns   : BLIND INDEX = HMAC-SHA256(blindKey, normalized value), hex.
--                      Allows exact / prefix lookup of encrypted identifiers.
-- =====================================================================
PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------
-- SHARED KERNEL
-- ---------------------------------------------------------------------
CREATE TABLE schema_migrations (
  module      TEXT NOT NULL,
  version     INTEGER NOT NULL,
  name        TEXT NOT NULL,
  applied_at  TEXT NOT NULL,
  checksum    TEXT NOT NULL,
  PRIMARY KEY (module, version)
);

CREATE TABLE counters (
  name   TEXT PRIMARY KEY,                       -- e.g. 'mrn', 'invoice', 'queue-2026-11-14'
  value  INTEGER NOT NULL DEFAULT 0 CHECK (value >= 0)
);

-- ---------------------------------------------------------------------
-- M1 AUT : authentication, users, roles, permissions, sessions, break-glass
-- ---------------------------------------------------------------------
CREATE TABLE roles (
  id           TEXT PRIMARY KEY,                 -- admin|doctor|nurse|receptionist|billing_clerk|pharmacist
  name         TEXT NOT NULL UNIQUE,
  description  TEXT NOT NULL
);

CREATE TABLE permissions (
  id           TEXT PRIMARY KEY,                 -- '<module>.<action>' e.g. 'patients.read'
  module       TEXT NOT NULL,
  action       TEXT NOT NULL,
  description  TEXT NOT NULL
);

CREATE TABLE role_permissions (
  role_id        TEXT NOT NULL REFERENCES roles(id),
  permission_id  TEXT NOT NULL REFERENCES permissions(id),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
  id                    TEXT PRIMARY KEY,
  username              TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name          TEXT NOT NULL,
  role_id               TEXT NOT NULL REFERENCES roles(id),
  password_hash         TEXT NOT NULL,           -- 'pbkdf2-sha256$<iterations>$<saltB64>$<hashB64>' (ADR-005)
  password_changed_at   TEXT NOT NULL,
  must_change_password  INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0,1)),
  is_active             INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  failed_attempts       INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until          TEXT,
  last_login_at         TEXT,
  created_at            TEXT NOT NULL,
  created_by            TEXT REFERENCES users(id),
  updated_at            TEXT NOT NULL
);
CREATE INDEX ix_users_role ON users(role_id);

CREATE TABLE staff_profiles (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL UNIQUE REFERENCES users(id),
  is_doctor       INTEGER NOT NULL DEFAULT 0 CHECK (is_doctor IN (0,1)),
  specialty       TEXT,
  license_number  TEXT,                          -- staff data, not PHI; placeholder values only in demo
  calendar_color  TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX ix_staff_profiles_doctor ON staff_profiles(is_doctor);

-- Added in AUT migration 002 (US-AUT-004: reject the last 5 passwords). Stores salted PBKDF2 hashes only.
CREATE TABLE password_history (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id),
  password_hash  TEXT NOT NULL,                  -- 'pbkdf2-sha256$<iterations>$<saltB64>$<hashB64>' of a previously set password
  created_at     TEXT NOT NULL
);
CREATE INDEX ix_password_history_user ON password_history(user_id, created_at);

CREATE TABLE sessions (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL REFERENCES users(id),
  token_hash        TEXT NOT NULL UNIQUE,        -- SHA-256 of the random cookie token (token itself never stored)
  csrf_token_hash   TEXT NOT NULL,
  created_at        TEXT NOT NULL,
  last_activity_at  TEXT NOT NULL,
  expires_at        TEXT NOT NULL,
  ip_address        TEXT,
  user_agent        TEXT,
  revoked_at        TEXT,
  revoke_reason     TEXT CHECK (revoke_reason IN ('logout','idle_timeout','expired','password_change','admin_revoke','deactivated') OR revoke_reason IS NULL)
);
CREATE INDEX ix_sessions_user ON sessions(user_id);
CREATE INDEX ix_sessions_expiry ON sessions(expires_at);

CREATE TABLE break_glass_events (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id),
  patient_id      TEXT NOT NULL REFERENCES patients(id),
  reason          TEXT NOT NULL CHECK (length(reason) >= 15),
  started_at      TEXT NOT NULL,
  ended_at        TEXT,
  reviewed_by     TEXT REFERENCES users(id),
  reviewed_at     TEXT,
  review_outcome  TEXT CHECK (review_outcome IN ('justified','not_justified','escalated') OR review_outcome IS NULL),
  review_note     TEXT
);
CREATE INDEX ix_break_glass_patient ON break_glass_events(patient_id);
CREATE INDEX ix_break_glass_unreviewed ON break_glass_events(reviewed_at);

-- ---------------------------------------------------------------------
-- M9 AUD : append-only, hash-chained audit log (ADR-010)
-- No foreign keys on purpose: audit rows must survive any other data change.
-- ---------------------------------------------------------------------
CREATE TABLE audit_log (
  seq             INTEGER PRIMARY KEY AUTOINCREMENT,
  id              TEXT NOT NULL UNIQUE,
  occurred_at     TEXT NOT NULL,
  user_id         TEXT,
  username        TEXT,                          -- snapshot
  role_id         TEXT,                          -- snapshot
  action          TEXT NOT NULL,                 -- e.g. 'patient.read', 'auth.login.failed'
  entity_type     TEXT,
  entity_id       TEXT,
  outcome         TEXT NOT NULL CHECK (outcome IN ('success','denied','failure')),
  summary         TEXT,                          -- PHI-free description (G-06)
  reason          TEXT,
  source_ip       TEXT,
  break_glass_id  TEXT,
  prev_hash       TEXT NOT NULL,                 -- 64 hex ('0'x64 for first row)
  row_hash        TEXT NOT NULL                  -- HMAC-SHA256(auditKey, prev_hash || canonical(row))
);
CREATE INDEX ix_audit_time ON audit_log(occurred_at);
CREATE INDEX ix_audit_user ON audit_log(user_id, occurred_at);
CREATE INDEX ix_audit_entity ON audit_log(entity_type, entity_id);
CREATE INDEX ix_audit_action ON audit_log(action);

CREATE TRIGGER trg_audit_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
CREATE TRIGGER trg_audit_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;

-- ---------------------------------------------------------------------
-- M2 PAT : patients (PHI)
-- ---------------------------------------------------------------------
CREATE TABLE patients (
  id                         TEXT PRIMARY KEY,
  mrn                        TEXT NOT NULL UNIQUE,         -- surrogate number 'MRN-000001' (not derived from PHI)
  first_name_enc             TEXT NOT NULL,                -- ENC
  last_name_enc              TEXT NOT NULL,                -- ENC
  birth_date_enc             TEXT NOT NULL,                -- ENC (YYYY-MM-DD)
  sex                        TEXT NOT NULL CHECK (sex IN ('F','M','X','U')),
  phone_enc                  TEXT,                         -- ENC
  email_enc                  TEXT,                         -- ENC
  address_line_enc           TEXT,                         -- ENC
  city_enc                   TEXT,                         -- ENC
  state                      TEXT CHECK (state IS NULL OR length(state) = 2),
  postal_code_enc            TEXT,                         -- ENC
  emergency_contact_name_enc  TEXT,                        -- ENC
  emergency_contact_phone_enc TEXT,                        -- ENC
  blood_group                TEXT CHECK (blood_group IS NULL OR blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  notes_enc                  TEXT,                         -- ENC
  first_name_bidx            TEXT NOT NULL,                -- blind indexes (HMAC) for search / duplicates
  last_name_bidx             TEXT NOT NULL,
  last_name_prefix_bidx      TEXT NOT NULL,                -- first 3 chars of normalized last name
  birth_date_bidx            TEXT NOT NULL,
  phone_bidx                 TEXT,
  is_active                  INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  deactivated_at             TEXT,
  deactivation_reason        TEXT,
  created_at                 TEXT NOT NULL,
  created_by                 TEXT NOT NULL REFERENCES users(id),
  updated_at                 TEXT NOT NULL,
  updated_by                 TEXT NOT NULL REFERENCES users(id)
);
CREATE INDEX ix_patients_last_name ON patients(last_name_bidx);
CREATE INDEX ix_patients_last_prefix ON patients(last_name_prefix_bidx);
CREATE INDEX ix_patients_phone ON patients(phone_bidx);
CREATE INDEX ix_patients_dup ON patients(first_name_bidx, last_name_bidx, birth_date_bidx);
CREATE INDEX ix_patients_active ON patients(is_active);

CREATE TABLE patient_allergies (
  id             TEXT PRIMARY KEY,
  patient_id     TEXT NOT NULL REFERENCES patients(id),
  allergen_enc   TEXT NOT NULL,                  -- ENC
  reaction_enc   TEXT,                           -- ENC
  severity       TEXT NOT NULL CHECK (severity IN ('mild','moderate','severe','unknown')),
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','resolved')),
  recorded_by    TEXT NOT NULL REFERENCES users(id),
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);
CREATE INDEX ix_allergies_patient ON patient_allergies(patient_id, status);

CREATE TABLE patient_conditions (
  id              TEXT PRIMARY KEY,
  patient_id      TEXT NOT NULL REFERENCES patients(id),
  condition_enc   TEXT NOT NULL,                 -- ENC
  onset_year      INTEGER CHECK (onset_year IS NULL OR onset_year BETWEEN 1900 AND 2200),
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','resolved')),
  recorded_by     TEXT NOT NULL REFERENCES users(id),
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX ix_conditions_patient ON patient_conditions(patient_id, status);

CREATE TABLE patient_consents (
  id                TEXT PRIMARY KEY,
  patient_id        TEXT NOT NULL REFERENCES patients(id),
  consent_type      TEXT NOT NULL CHECK (consent_type IN ('privacy_notice','treatment','data_sharing')),
  document_version  TEXT NOT NULL,
  method            TEXT NOT NULL CHECK (method IN ('in_person','written','electronic')),
  acknowledged_at   TEXT NOT NULL,
  recorded_by       TEXT NOT NULL REFERENCES users(id),
  revoked_at        TEXT
);
CREATE INDEX ix_consents_patient ON patient_consents(patient_id, consent_type);

CREATE TABLE patient_change_history (
  id             TEXT PRIMARY KEY,
  patient_id     TEXT NOT NULL REFERENCES patients(id),
  changed_at     TEXT NOT NULL,
  changed_by     TEXT NOT NULL REFERENCES users(id),
  field_name     TEXT NOT NULL,
  old_value_enc  TEXT,                           -- ENC
  new_value_enc  TEXT,                           -- ENC
  reason         TEXT
);
CREATE INDEX ix_patient_history ON patient_change_history(patient_id, changed_at);

-- ---------------------------------------------------------------------
-- M3 APT : schedules and appointments
-- ---------------------------------------------------------------------
CREATE TABLE doctor_schedules (
  id             TEXT PRIMARY KEY,
  doctor_id      TEXT NOT NULL REFERENCES staff_profiles(id),
  weekday        INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),   -- 0 = Sunday
  start_time     TEXT NOT NULL,
  end_time       TEXT NOT NULL,
  slot_minutes   INTEGER NOT NULL CHECK (slot_minutes BETWEEN 5 AND 120),
  is_active      INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  effective_from TEXT NOT NULL,
  effective_to   TEXT,
  created_at     TEXT NOT NULL,
  CHECK (start_time < end_time)
);
CREATE INDEX ix_schedules_doctor ON doctor_schedules(doctor_id, weekday);

CREATE TABLE doctor_time_off (
  id          TEXT PRIMARY KEY,
  doctor_id   TEXT NOT NULL REFERENCES staff_profiles(id),
  starts_at   TEXT NOT NULL,
  ends_at     TEXT NOT NULL,
  reason      TEXT,
  created_by  TEXT NOT NULL REFERENCES users(id),
  created_at  TEXT NOT NULL,
  CHECK (starts_at < ends_at)
);
CREATE INDEX ix_time_off_doctor ON doctor_time_off(doctor_id, starts_at);

CREATE TABLE appointments (
  id                    TEXT PRIMARY KEY,
  patient_id            TEXT NOT NULL REFERENCES patients(id),
  doctor_id             TEXT NOT NULL REFERENCES staff_profiles(id),
  start_at              TEXT NOT NULL,
  end_at                TEXT NOT NULL,
  appointment_type      TEXT NOT NULL CHECK (appointment_type IN ('scheduled','walk_in')),
  status                TEXT NOT NULL CHECK (status IN ('scheduled','checked_in','in_consultation','completed','cancelled','no_show')),
  reason_enc            TEXT,                    -- ENC
  queue_date            TEXT,
  queue_number          INTEGER CHECK (queue_number IS NULL OR queue_number > 0),
  checked_in_at         TEXT,
  cancelled_at          TEXT,
  cancel_reason         TEXT,
  rescheduled_from_id   TEXT REFERENCES appointments(id),
  created_at            TEXT NOT NULL,
  created_by            TEXT NOT NULL REFERENCES users(id),
  updated_at            TEXT NOT NULL,
  updated_by            TEXT NOT NULL REFERENCES users(id),
  CHECK (end_at > start_at)
);
-- Hard guarantee against double-booking a doctor slot (BR-APT-01); overlap logic is in the service.
CREATE UNIQUE INDEX ux_appointments_doctor_slot ON appointments(doctor_id, start_at)
  WHERE status IN ('scheduled','checked_in','in_consultation');
CREATE INDEX ix_appointments_patient ON appointments(patient_id, start_at);
CREATE INDEX ix_appointments_doctor_day ON appointments(doctor_id, start_at);
CREATE INDEX ix_appointments_queue ON appointments(queue_date, status);

-- ---------------------------------------------------------------------
-- M4 VIS : visits, vitals, diagnoses, notes
-- ---------------------------------------------------------------------
CREATE TABLE icd10_codes (
  code         TEXT PRIMARY KEY,
  description  TEXT NOT NULL,
  is_active    INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  source       TEXT NOT NULL                     -- citation of the approved code list (G-12)
);

CREATE TABLE visits (
  id                  TEXT PRIMARY KEY,
  appointment_id      TEXT UNIQUE REFERENCES appointments(id),
  patient_id          TEXT NOT NULL REFERENCES patients(id),
  doctor_id           TEXT NOT NULL REFERENCES staff_profiles(id),
  status              TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','completed')),
  started_at          TEXT NOT NULL,
  ended_at            TEXT,
  chief_complaint_enc TEXT,                      -- ENC
  history_enc         TEXT,                      -- ENC
  examination_enc     TEXT,                      -- ENC
  plan_enc            TEXT,                      -- ENC
  follow_up_date      TEXT,
  created_by          TEXT NOT NULL REFERENCES users(id),
  created_at          TEXT NOT NULL,
  updated_by          TEXT NOT NULL REFERENCES users(id),
  updated_at          TEXT NOT NULL
);
CREATE INDEX ix_visits_patient ON visits(patient_id, started_at);
CREATE INDEX ix_visits_doctor ON visits(doctor_id, started_at);
CREATE INDEX ix_visits_status ON visits(status);

CREATE TABLE visit_vitals (
  id                  TEXT PRIMARY KEY,
  visit_id            TEXT NOT NULL REFERENCES visits(id),
  recorded_at         TEXT NOT NULL,
  recorded_by         TEXT NOT NULL REFERENCES users(id),
  systolic_mmhg       INTEGER CHECK (systolic_mmhg IS NULL OR systolic_mmhg BETWEEN 40 AND 300),
  diastolic_mmhg      INTEGER CHECK (diastolic_mmhg IS NULL OR diastolic_mmhg BETWEEN 20 AND 200),
  heart_rate_bpm      INTEGER CHECK (heart_rate_bpm IS NULL OR heart_rate_bpm BETWEEN 20 AND 250),
  temperature_c_x10   INTEGER CHECK (temperature_c_x10 IS NULL OR temperature_c_x10 BETWEEN 250 AND 450),
  respiratory_rate    INTEGER CHECK (respiratory_rate IS NULL OR respiratory_rate BETWEEN 4 AND 80),
  spo2_pct            INTEGER CHECK (spo2_pct IS NULL OR spo2_pct BETWEEN 50 AND 100),
  weight_g            INTEGER CHECK (weight_g IS NULL OR weight_g BETWEEN 300 AND 500000),
  height_mm           INTEGER CHECK (height_mm IS NULL OR height_mm BETWEEN 300 AND 2500)
  -- numeric ranges are PLACEHOLDERS, configurable, pending clinical approval (G-12)
);
CREATE INDEX ix_vitals_visit ON visit_vitals(visit_id, recorded_at);

CREATE TABLE diagnoses (
  id           TEXT PRIMARY KEY,
  visit_id     TEXT NOT NULL REFERENCES visits(id),
  icd10_code   TEXT NOT NULL REFERENCES icd10_codes(code),
  is_primary   INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
  comment_enc  TEXT,                             -- ENC
  created_by   TEXT NOT NULL REFERENCES users(id),
  created_at   TEXT NOT NULL,
  UNIQUE (visit_id, icd10_code)
);
CREATE UNIQUE INDEX ux_diagnoses_primary ON diagnoses(visit_id) WHERE is_primary = 1;
CREATE INDEX ix_diagnoses_code ON diagnoses(icd10_code);

CREATE TABLE clinical_notes (
  id          TEXT PRIMARY KEY,
  visit_id    TEXT NOT NULL REFERENCES visits(id),
  note_type   TEXT NOT NULL DEFAULT 'soap' CHECK (note_type IN ('soap','free')),
  body_enc    TEXT NOT NULL,                     -- ENC
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','signed')),
  content_mac TEXT,                              -- HMAC-SHA256 of plaintext body, set at signing (integrity, G-08)
  created_by  TEXT NOT NULL REFERENCES users(id),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  signed_by   TEXT REFERENCES users(id),
  signed_at   TEXT,
  CHECK ((status = 'signed') = (signed_at IS NOT NULL AND signed_by IS NOT NULL AND content_mac IS NOT NULL))
);
CREATE INDEX ix_notes_visit ON clinical_notes(visit_id);

CREATE TRIGGER trg_notes_signed_immutable BEFORE UPDATE ON clinical_notes
WHEN OLD.status = 'signed'
BEGIN SELECT RAISE(ABORT, 'signed clinical note is immutable; add an addendum'); END;
CREATE TRIGGER trg_notes_no_delete BEFORE DELETE ON clinical_notes
BEGIN SELECT RAISE(ABORT, 'clinical notes cannot be deleted'); END;

CREATE TABLE note_addenda (
  id          TEXT PRIMARY KEY,
  note_id     TEXT NOT NULL REFERENCES clinical_notes(id),
  body_enc    TEXT NOT NULL,                     -- ENC
  reason      TEXT NOT NULL,
  created_by  TEXT NOT NULL REFERENCES users(id),
  created_at  TEXT NOT NULL
);
CREATE INDEX ix_addenda_note ON note_addenda(note_id, created_at);
CREATE TRIGGER trg_addenda_no_update BEFORE UPDATE ON note_addenda
BEGIN SELECT RAISE(ABORT, 'addenda are immutable'); END;
CREATE TRIGGER trg_addenda_no_delete BEFORE DELETE ON note_addenda
BEGIN SELECT RAISE(ABORT, 'addenda cannot be deleted'); END;

-- Clinical records are never hard-deleted (G-07)
CREATE TRIGGER trg_patients_no_delete BEFORE DELETE ON patients
BEGIN SELECT RAISE(ABORT, 'patients cannot be deleted; deactivate instead'); END;
CREATE TRIGGER trg_visits_no_delete BEFORE DELETE ON visits
BEGIN SELECT RAISE(ABORT, 'visits cannot be deleted'); END;

-- ---------------------------------------------------------------------
-- M7 INV (declared before M5 because prescription_lines references items)
-- ---------------------------------------------------------------------
CREATE TABLE inventory_items (
  id             TEXT PRIMARY KEY,
  sku            TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  category       TEXT NOT NULL CHECK (category IN ('medicine','supply')),
  unit           TEXT NOT NULL,                  -- e.g. 'tablet','ml','box'
  reorder_level  INTEGER NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  is_controlled  INTEGER NOT NULL DEFAULT 0 CHECK (is_controlled = 0),   -- MVP: controlled substances not supported (CQ-011)
  is_active      INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at     TEXT NOT NULL,
  created_by     TEXT NOT NULL REFERENCES users(id),
  updated_at     TEXT NOT NULL
);
CREATE INDEX ix_items_name ON inventory_items(name);
CREATE INDEX ix_items_active ON inventory_items(is_active, category);

CREATE TABLE inventory_batches (
  id                TEXT PRIMARY KEY,
  item_id           TEXT NOT NULL REFERENCES inventory_items(id),
  batch_number      TEXT NOT NULL,
  expiry_date       TEXT NOT NULL,
  quantity_on_hand  INTEGER NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  unit_cost_cents   INTEGER CHECK (unit_cost_cents IS NULL OR unit_cost_cents >= 0),
  received_at       TEXT NOT NULL,
  created_by        TEXT NOT NULL REFERENCES users(id),
  UNIQUE (item_id, batch_number)
);
CREATE INDEX ix_batches_item_expiry ON inventory_batches(item_id, expiry_date);
CREATE INDEX ix_batches_expiry ON inventory_batches(expiry_date);

CREATE TABLE stock_movements (
  id              TEXT PRIMARY KEY,
  item_id         TEXT NOT NULL REFERENCES inventory_items(id),
  batch_id        TEXT NOT NULL REFERENCES inventory_batches(id),
  movement_type   TEXT NOT NULL CHECK (movement_type IN ('in','out','adjust','dispense')),
  quantity_delta  INTEGER NOT NULL CHECK (quantity_delta <> 0),
  reason          TEXT,
  ref_type        TEXT,
  ref_id          TEXT,
  performed_by    TEXT NOT NULL REFERENCES users(id),
  occurred_at     TEXT NOT NULL,
  CHECK (movement_type <> 'adjust' OR reason IS NOT NULL)
);
CREATE INDEX ix_movements_item ON stock_movements(item_id, occurred_at);
CREATE INDEX ix_movements_batch ON stock_movements(batch_id);

-- ---------------------------------------------------------------------
-- M5 RX : prescriptions, lab orders and results
-- ---------------------------------------------------------------------
CREATE TABLE prescriptions (
  id                          TEXT PRIMARY KEY,
  visit_id                    TEXT NOT NULL REFERENCES visits(id),
  patient_id                  TEXT NOT NULL REFERENCES patients(id),
  doctor_id                   TEXT NOT NULL REFERENCES staff_profiles(id),
  status                      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','partially_dispensed','dispensed','cancelled')),
  issued_at                   TEXT,
  notes_enc                   TEXT,              -- ENC
  allergy_override_reason_enc TEXT,              -- ENC (advisory warning overridden by clinician, G-09)
  cancel_reason               TEXT,
  created_by                  TEXT NOT NULL REFERENCES users(id),
  created_at                  TEXT NOT NULL,
  updated_at                  TEXT NOT NULL
);
CREATE INDEX ix_rx_visit ON prescriptions(visit_id);
CREATE INDEX ix_rx_patient ON prescriptions(patient_id, created_at);
CREATE INDEX ix_rx_status ON prescriptions(status);

CREATE TABLE prescription_lines (
  id                  TEXT PRIMARY KEY,
  prescription_id     TEXT NOT NULL REFERENCES prescriptions(id),
  line_no             INTEGER NOT NULL CHECK (line_no > 0),
  item_id             TEXT REFERENCES inventory_items(id),
  drug_name           TEXT NOT NULL,
  strength            TEXT,
  dose                TEXT NOT NULL,
  frequency           TEXT NOT NULL,
  duration_days       INTEGER NOT NULL CHECK (duration_days > 0),
  quantity            INTEGER NOT NULL CHECK (quantity > 0),
  dispensed_quantity  INTEGER NOT NULL DEFAULT 0 CHECK (dispensed_quantity >= 0),
  instructions_enc    TEXT,                      -- ENC
  UNIQUE (prescription_id, line_no),
  CHECK (dispensed_quantity <= quantity)
);
CREATE INDEX ix_rx_lines_item ON prescription_lines(item_id);

CREATE TABLE lab_orders (
  id          TEXT PRIMARY KEY,
  visit_id    TEXT NOT NULL REFERENCES visits(id),
  patient_id  TEXT NOT NULL REFERENCES patients(id),
  test_name   TEXT NOT NULL,
  priority    TEXT NOT NULL DEFAULT 'routine' CHECK (priority IN ('routine','urgent')),
  status      TEXT NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered','resulted','cancelled')),
  notes_enc   TEXT,                              -- ENC
  ordered_by  TEXT NOT NULL REFERENCES users(id),
  ordered_at  TEXT NOT NULL
);
CREATE INDEX ix_lab_orders_visit ON lab_orders(visit_id);
CREATE INDEX ix_lab_orders_status ON lab_orders(status);

CREATE TABLE lab_results (
  id               TEXT PRIMARY KEY,
  lab_order_id     TEXT NOT NULL UNIQUE REFERENCES lab_orders(id),
  result_enc       TEXT NOT NULL,                -- ENC
  unit             TEXT,
  reference_range  TEXT,
  abnormal_flag    TEXT NOT NULL DEFAULT 'unknown' CHECK (abnormal_flag IN ('normal','low','high','critical','unknown')),
  comment_enc      TEXT,                         -- ENC
  entered_by       TEXT NOT NULL REFERENCES users(id),
  entered_at       TEXT NOT NULL
);

-- dispensations belong to M7 INV but reference prescription_lines (cross-module FK register, relationships.md)
CREATE TABLE dispensations (
  id                    TEXT PRIMARY KEY,
  prescription_line_id  TEXT NOT NULL REFERENCES prescription_lines(id),
  batch_id              TEXT NOT NULL REFERENCES inventory_batches(id),
  stock_movement_id     TEXT NOT NULL UNIQUE REFERENCES stock_movements(id),
  quantity              INTEGER NOT NULL CHECK (quantity > 0),
  dispensed_by          TEXT NOT NULL REFERENCES users(id),
  dispensed_at          TEXT NOT NULL
);
CREATE INDEX ix_dispensations_line ON dispensations(prescription_line_id);
CREATE INDEX ix_dispensations_batch ON dispensations(batch_id);

-- G-10: block dispensing expired stock at database level (service also checks and returns EXPIRED_STOCK)
CREATE TRIGGER trg_dispense_block_expired BEFORE INSERT ON dispensations
WHEN (SELECT expiry_date FROM inventory_batches WHERE id = NEW.batch_id) < date('now')
BEGIN SELECT RAISE(ABORT, 'cannot dispense expired stock'); END;

-- ---------------------------------------------------------------------
-- M6 BIL : services, invoices, payments, refunds
-- ---------------------------------------------------------------------
CREATE TABLE services (
  id              TEXT PRIMARY KEY,
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  price_cents     INTEGER NOT NULL CHECK (price_cents >= 0),
  tax_applicable  INTEGER NOT NULL DEFAULT 0 CHECK (tax_applicable IN (0,1)),
  is_active       INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE TABLE invoices (
  id               TEXT PRIMARY KEY,
  invoice_number   TEXT NOT NULL UNIQUE,         -- 'INV-000001'
  patient_id       TEXT NOT NULL REFERENCES patients(id),
  visit_id         TEXT REFERENCES visits(id),
  status           TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','partially_paid','paid','void')),
  subtotal_cents   INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
  discount_cents   INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  discount_reason  TEXT,
  tax_rate_bp      INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate_bp BETWEEN 0 AND 10000),
  tax_cents        INTEGER NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  total_cents      INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  paid_cents       INTEGER NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
  refunded_cents   INTEGER NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
  issued_at        TEXT,
  voided_at        TEXT,
  void_reason      TEXT,
  created_by       TEXT NOT NULL REFERENCES users(id),
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  CHECK (discount_cents <= subtotal_cents),
  CHECK (total_cents = subtotal_cents - discount_cents + tax_cents),
  CHECK (paid_cents - refunded_cents <= total_cents),
  CHECK (refunded_cents <= paid_cents),
  CHECK (discount_cents = 0 OR discount_reason IS NOT NULL)
);
CREATE INDEX ix_invoices_patient ON invoices(patient_id, created_at);
CREATE INDEX ix_invoices_status ON invoices(status);
CREATE INDEX ix_invoices_visit ON invoices(visit_id);
CREATE INDEX ix_invoices_issued ON invoices(issued_at);

CREATE TABLE invoice_lines (
  id                TEXT PRIMARY KEY,
  invoice_id        TEXT NOT NULL REFERENCES invoices(id),
  service_id        TEXT REFERENCES services(id),
  description       TEXT NOT NULL,
  quantity          INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents  INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  line_total_cents  INTEGER NOT NULL CHECK (line_total_cents >= 0),
  tax_applicable    INTEGER NOT NULL DEFAULT 0 CHECK (tax_applicable IN (0,1)),
  CHECK (line_total_cents = quantity * unit_price_cents)
);
CREATE INDEX ix_invoice_lines_invoice ON invoice_lines(invoice_id);

CREATE TABLE payments (
  id            TEXT PRIMARY KEY,
  invoice_id    TEXT NOT NULL REFERENCES invoices(id),
  method        TEXT NOT NULL CHECK (method IN ('cash','card_simulated')),
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  reference     TEXT,                            -- simulated terminal reference; NEVER card data (G / BR-BIL)
  is_simulated  INTEGER NOT NULL DEFAULT 0 CHECK (is_simulated IN (0,1)),
  received_by   TEXT NOT NULL REFERENCES users(id),
  received_at   TEXT NOT NULL,
  CHECK ((method = 'card_simulated') = (is_simulated = 1))
);
CREATE INDEX ix_payments_invoice ON payments(invoice_id);
CREATE INDEX ix_payments_received ON payments(received_at);

CREATE TABLE refunds (
  id             TEXT PRIMARY KEY,
  payment_id     TEXT NOT NULL REFERENCES payments(id),
  invoice_id     TEXT NOT NULL REFERENCES invoices(id),
  amount_cents   INTEGER NOT NULL CHECK (amount_cents > 0),
  reason         TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','rejected')),
  requested_by   TEXT NOT NULL REFERENCES users(id),
  requested_at   TEXT NOT NULL,
  decided_by     TEXT REFERENCES users(id),
  decided_at     TEXT,
  decision_note  TEXT,
  CHECK (decided_by IS NULL OR decided_by <> requested_by),      -- separation of duties
  CHECK ((status = 'requested') = (decided_at IS NULL))
);
CREATE INDEX ix_refunds_payment ON refunds(payment_id);
CREATE INDEX ix_refunds_status ON refunds(status);

-- ---------------------------------------------------------------------
-- M10 SET : settings and backup registry
-- ---------------------------------------------------------------------
CREATE TABLE settings (
  key          TEXT PRIMARY KEY,                 -- dotted camelCase e.g. 'security.sessionTimeoutMinutes'
  value        TEXT NOT NULL,
  value_type   TEXT NOT NULL CHECK (value_type IN ('string','integer','boolean','json')),
  description  TEXT,
  updated_by   TEXT REFERENCES users(id),
  updated_at   TEXT NOT NULL
);

CREATE TABLE backups_registry (
  id           TEXT PRIMARY KEY,
  kind         TEXT NOT NULL CHECK (kind IN ('backup','restore')),
  file_name    TEXT NOT NULL,
  size_bytes   INTEGER CHECK (size_bytes IS NULL OR size_bytes >= 0),
  sha256       TEXT,
  app_version  TEXT,
  status       TEXT NOT NULL CHECK (status IN ('started','completed','failed','verified')),
  detail       TEXT,
  created_by   TEXT NOT NULL REFERENCES users(id),
  created_at   TEXT NOT NULL
);
CREATE INDEX ix_backups_created ON backups_registry(created_at);
