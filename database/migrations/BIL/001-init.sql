-- BIL migration 001: services, invoices, payments, refunds
-- Split from specs/database-schema.sql (source of truth). Do not edit after it has been applied.

CREATE TABLE services (
  id              TEXT PRIMARY KEY,
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  price_cents     INTEGER NOT NULL CHECK (price_cents >= 0),
  tax_applicable  INTEGER NOT NULL DEFAULT 0 CHECK (tax_applicable IN (0,1)),
  is_active       INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE TABLE invoices (
  id               TEXT PRIMARY KEY,
  invoice_number   TEXT NOT NULL UNIQUE,         -- 'INV-000001'
  patient_id       TEXT NOT NULL REFERENCES patients(id),
  visit_id         TEXT REFERENCES visits(id),
  status           TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','partially_paid','paid','void')),
  subtotal_cents   INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
  discount_cents   INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  discount_reason  TEXT,
  tax_rate_bp      INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate_bp BETWEEN 0 AND 10000),
  tax_cents        INTEGER NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  total_cents      INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  paid_cents       INTEGER NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
  refunded_cents   INTEGER NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
  issued_at        TEXT,
  voided_at        TEXT,
  void_reason      TEXT,
  created_by       TEXT NOT NULL REFERENCES users(id),
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  CHECK (discount_cents <= subtotal_cents),
  CHECK (total_cents = subtotal_cents - discount_cents + tax_cents),
  CHECK (paid_cents - refunded_cents <= total_cents),
  CHECK (refunded_cents <= paid_cents),
  CHECK (discount_cents = 0 OR discount_reason IS NOT NULL)
);
CREATE INDEX ix_invoices_patient ON invoices(patient_id, created_at);
CREATE INDEX ix_invoices_status ON invoices(status);
CREATE INDEX ix_invoices_visit ON invoices(visit_id);
CREATE INDEX ix_invoices_issued ON invoices(issued_at);

CREATE TABLE invoice_lines (
  id                TEXT PRIMARY KEY,
  invoice_id        TEXT NOT NULL REFERENCES invoices(id),
  service_id        TEXT REFERENCES services(id),
  description       TEXT NOT NULL,
  quantity          INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents  INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  line_total_cents  INTEGER NOT NULL CHECK (line_total_cents >= 0),
  tax_applicable    INTEGER NOT NULL DEFAULT 0 CHECK (tax_applicable IN (0,1)),
  CHECK (line_total_cents = quantity * unit_price_cents)
);
CREATE INDEX ix_invoice_lines_invoice ON invoice_lines(invoice_id);

CREATE TABLE payments (
  id            TEXT PRIMARY KEY,
  invoice_id    TEXT NOT NULL REFERENCES invoices(id),
  method        TEXT NOT NULL CHECK (method IN ('cash','card_simulated')),
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  reference     TEXT,                            -- simulated terminal reference; NEVER card data (G / BR-BIL)
  is_simulated  INTEGER NOT NULL DEFAULT 0 CHECK (is_simulated IN (0,1)),
  received_by   TEXT NOT NULL REFERENCES users(id),
  received_at   TEXT NOT NULL,
  CHECK ((method = 'card_simulated') = (is_simulated = 1))
);
CREATE INDEX ix_payments_invoice ON payments(invoice_id);
CREATE INDEX ix_payments_received ON payments(received_at);

CREATE TABLE refunds (
  id             TEXT PRIMARY KEY,
  payment_id     TEXT NOT NULL REFERENCES payments(id),
  invoice_id     TEXT NOT NULL REFERENCES invoices(id),
  amount_cents   INTEGER NOT NULL CHECK (amount_cents > 0),
  reason         TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','rejected')),
  requested_by   TEXT NOT NULL REFERENCES users(id),
  requested_at   TEXT NOT NULL,
  decided_by     TEXT REFERENCES users(id),
  decided_at     TEXT,
  decision_note  TEXT,
  CHECK (decided_by IS NULL OR decided_by <> requested_by),      -- separation of duties
  CHECK ((status = 'requested') = (decided_at IS NULL))
);
CREATE INDEX ix_refunds_payment ON refunds(payment_id);
CREATE INDEX ix_refunds_status ON refunds(status);
