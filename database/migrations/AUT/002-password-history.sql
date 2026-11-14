-- AUT migration 002: password history (US-AUT-004 "reject the last 5 passwords"). Stores salted PBKDF2 hashes only.
-- NOTE for specs owner: specs/database-schema.sql, specs/erd.mmd and specs/data-model.md must gain this table
-- (the schema-sync test compares them with the migrations).

CREATE TABLE password_history (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id),
  password_hash  TEXT NOT NULL,                  -- 'pbkdf2-sha256$<iterations>$<saltB64>$<hashB64>' of a previously set password
  created_at     TEXT NOT NULL
);
CREATE INDEX ix_password_history_user ON password_history(user_id, created_at);
