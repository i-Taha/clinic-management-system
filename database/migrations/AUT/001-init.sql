-- AUT migration 001: roles, permissions, users, staff profiles, sessions, break-glass (FK to patients resolves once PAT is migrated)
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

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
