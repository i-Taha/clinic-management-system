-- INV migration 001: inventory items, batches, stock movements, dispensations (FK to prescription_lines resolves once RX is migrated)
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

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
