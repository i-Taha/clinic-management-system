-- CORE migration 001: shared-kernel tables (schema_migrations is created by the migration runner)
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

CREATE TABLE counters (
  name   TEXT PRIMARY KEY,                       -- e.g. 'mrn', 'invoice', 'queue-2026-11-14'
  value  INTEGER NOT NULL DEFAULT 0 CHECK (value >= 0)
);
