-- APT migration 001: doctor schedules, time off, appointments
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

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
