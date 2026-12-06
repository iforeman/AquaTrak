-- 0013: a tank budget. Two new tables, both new (additive), so a user DB that predates
-- this migration just gains two empty tables and keeps every existing row intact.

-- budget_items: the catalog an entry can pick from. `designation` is the human label
-- (e.g. "20% water change"); `category_id` points at expense_categories. `hidden` is an
-- INTEGER-boolean soft delete so listItems() can hide an item without dropping the row.
CREATE TABLE IF NOT EXISTS budget_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  designation TEXT NOT NULL,
  category_id INTEGER,               -- -> expense_categories.id
  unit_price  REAL,                 -- null = price not entered (entered per entry)
  hidden      INTEGER NOT NULL DEFAULT 0
);

-- budget_entries: one spend or one income. `kind` is the sign, `line` the bucket within
-- it. `tank_id` is null for a whole-keep entry (all tanks); when set, the entry also
-- mirrors into that tank's ledger. No FK / cascade in the DDL (as anywhere else here);
-- the tank delete cascades by hand via CHILD_TABLES.
CREATE TABLE IF NOT EXISTS budget_entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  line        TEXT NOT NULL,         -- expense: other|tank|equipment|electricity|fish|plant|invert
                                        -- income:  other|fish|plant|invert
  item_id     INTEGER,              -- -> budget_items.id
  label       TEXT NOT NULL,        -- display line
  category_id INTEGER,              -- -> expense_categories.id
  supplier_id INTEGER,              -- -> suppliers.id
  tank_id     TEXT,                -- null = all tanks
  unit_price  REAL NOT NULL,
  quantity    REAL NOT NULL DEFAULT 1,
  date_iso    TEXT NOT NULL,
  notes       TEXT,
  created_at  TEXT NOT NULL
);

-- The chart / breakdown read entries by date, and a per-tank ledger read narrows by tank
-- first. Cover both, newest by date.
CREATE INDEX IF NOT EXISTS idx_budget_entries_date_iso ON budget_entries (date_iso);
CREATE INDEX IF NOT EXISTS idx_budget_entries_tank_date ON budget_entries (tank_id, date_iso);
