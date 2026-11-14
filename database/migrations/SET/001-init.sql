-- SET migration 001: settings and backup registry
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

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
