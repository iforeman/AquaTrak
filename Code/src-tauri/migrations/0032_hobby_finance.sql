-- 0032 (39-help-01): hobby Finances. Additive only: category rules, bank-statement imports, a monthly budget
-- per category, notes and reminders on customers and suppliers, invoice lines, two new nullable columns on
-- budget_entries and three defaulted ones on invoices. A user DB that predates this keeps every existing row.

CREATE TABLE IF NOT EXISTS finance_rules (
  id          INTEGER PRIMARY KEY,
  pattern     TEXT NOT NULL,
  "match"     TEXT NOT NULL DEFAULT 'contains' CHECK ("match" IN ('contains','starts','regex')),
  category_id INTEGER,                                          -- -> expense_categories.id
  kind        TEXT CHECK (kind IS NULL OR kind IN ('expense','income')),
  priority    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS statement_imports (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  file_name   TEXT NOT NULL,
  imported_at TEXT NOT NULL,
  rows        INTEGER NOT NULL,
  added       INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS category_budgets (
  category_id INTEGER PRIMARY KEY,                              -- -> expense_categories.id
  monthly     REAL NOT NULL CHECK (monthly >= 0)
);

CREATE TABLE IF NOT EXISTS contact_notes (
  id         INTEGER PRIMARY KEY,
  party      TEXT NOT NULL CHECK (party IN ('customer','supplier')),
  party_id   INTEGER NOT NULL,
  date_iso   TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('note','call','email','meeting','order')),
  text       TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_reminders (
  id         INTEGER PRIMARY KEY,
  party      TEXT NOT NULL CHECK (party IN ('customer','supplier')),
  party_id   INTEGER NOT NULL,
  due_iso    TEXT NOT NULL,
  text       TEXT NOT NULL,
  done_iso   TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invoice_lines (
  id          INTEGER PRIMARY KEY,
  invoice_id  INTEGER NOT NULL,                                 -- -> invoices.id
  description TEXT NOT NULL,
  quantity    REAL NOT NULL,
  unit_price  REAL NOT NULL,
  sort        INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE budget_entries ADD COLUMN import_id INTEGER;  -- -> statement_imports.id
ALTER TABLE budget_entries ADD COLUMN import_hash TEXT;   -- the statement line, so it is booked once
ALTER TABLE invoices ADD COLUMN discount_pct REAL NOT NULL DEFAULT 0;
ALTER TABLE invoices ADD COLUMN tax_pct REAL NOT NULL DEFAULT 0;
ALTER TABLE invoices ADD COLUMN draft INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_budget_entries_import_hash ON budget_entries(import_hash);
CREATE INDEX IF NOT EXISTS idx_contact_notes_party ON contact_notes(party, party_id);
CREATE INDEX IF NOT EXISTS idx_contact_reminders_party ON contact_reminders(party, party_id);
CREATE INDEX IF NOT EXISTS idx_invoice_lines_invoice ON invoice_lines(invoice_id);
