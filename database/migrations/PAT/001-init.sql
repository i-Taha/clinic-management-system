-- PAT migration 001: patients (PHI), allergies, conditions, consents, change history
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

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

CREATE TRIGGER trg_patients_no_delete BEFORE DELETE ON patients
BEGIN SELECT RAISE(ABORT, 'patients cannot be deleted; deactivate instead'); END;
