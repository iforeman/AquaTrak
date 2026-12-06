-- 0028 (35-build-01): accounting. Additive only: customers (the suppliers' fields), invoices (sales to
-- customers, purchases from suppliers, optionally for a piece of equipment so its warranty is tracked), and
-- two new nullable columns on budget_entries. A user DB that predates this keeps every existing row.

CREATE TABLE IF NOT EXISTS customers (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  address       TEXT,
  address_line2 TEXT,
  postal_code   TEXT,
  city          TEXT,
  country       TEXT,
  phone         TEXT,
  email         TEXT,
  url           TEXT,
  contact       TEXT,
  notes         TEXT,
  hidden        INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

ALTER TABLE budget_entries ADD COLUMN customer_id INTEGER; -- -> customers.id (income)
ALTER TABLE budget_entries ADD COLUMN invoice_id INTEGER;  -- -> invoices.id (booked when paid)

CREATE TABLE IF NOT EXISTS invoices (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  direction         TEXT NOT NULL CHECK (direction IN ('sale','purchase')),
  number            TEXT,
  supplier_id       INTEGER,
  customer_id       INTEGER,
  tank_id           TEXT,
  equipment_id      INTEGER,
  issue_date_iso    TEXT NOT NULL,
  due_date_iso      TEXT,
  total             REAL NOT NULL CHECK (total >= 0),
  paid_date_iso     TEXT,
  warranty_until_iso TEXT,
  document_path     TEXT,
  document_name     TEXT,
  notes             TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invoices_supplier ON invoices(supplier_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_equipment ON invoices(equipment_id);
CREATE INDEX IF NOT EXISTS idx_budget_entries_invoice ON budget_entries(invoice_id);
