-- RX migration 001: prescriptions, prescription lines, lab orders and results
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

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
