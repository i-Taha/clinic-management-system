-- AUD migration 001: append-only hash-chained audit log
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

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
