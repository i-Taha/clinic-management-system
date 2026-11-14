-- VIS migration 001: ICD-10 reference, visits, vitals, diagnoses, notes, addenda
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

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

CREATE TRIGGER trg_visits_no_delete BEFORE DELETE ON visits
BEGIN SELECT RAISE(ABORT, 'visits cannot be deleted'); END;
