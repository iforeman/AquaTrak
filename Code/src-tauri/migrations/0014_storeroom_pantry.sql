-- 0014: Storeroom and Pantry. tank_id becomes nullable on both tables: equipment with no aquarium is in the
-- Storeroom, and supplies live in the Pantry. SQLite cannot drop NOT NULL, so both tables are rebuilt keeping every
-- id (removals.item_ref and ledger source_id point at them). Supplies gain an amount left and an in-stock flag.
CREATE TABLE tank_equipment_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tank_id TEXT, category TEXT NOT NULL,
  name TEXT NOT NULL, purchase_date_iso TEXT, age_months INTEGER, price_paid REAL,
  condition TEXT NOT NULL, notes TEXT NOT NULL, created_at TEXT NOT NULL,
  is_archived INTEGER NOT NULL DEFAULT 0, last_serviced_iso TEXT,
  brand TEXT, model TEXT, serial_no TEXT, watts REAL, hours_per_day REAL, warranty_until_iso TEXT,
  supplier_id INTEGER, source_url TEXT, expense_category_id INTEGER
);
INSERT INTO tank_equipment_new SELECT id, tank_id, category, name, purchase_date_iso, age_months, price_paid, condition, notes, created_at, is_archived, last_serviced_iso, brand, model, serial_no, watts, hours_per_day, warranty_until_iso, supplier_id, source_url, expense_category_id FROM tank_equipment;
DROP TABLE tank_equipment;
ALTER TABLE tank_equipment_new RENAME TO tank_equipment;
CREATE TABLE tank_supplies_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tank_id TEXT, category TEXT NOT NULL,
  product_name TEXT NOT NULL, opened_date_iso TEXT, expiry_date_iso TEXT, price_paid REAL,
  notes TEXT NOT NULL, created_at TEXT NOT NULL, is_archived INTEGER NOT NULL DEFAULT 0,
  supplier_id INTEGER, source_url TEXT, expense_category_id INTEGER,
  quantity_left REAL, quantity_unit TEXT, in_stock INTEGER NOT NULL DEFAULT 1
);
INSERT INTO tank_supplies_new (id, tank_id, category, product_name, opened_date_iso, expiry_date_iso, price_paid, notes, created_at, is_archived, supplier_id, source_url, expense_category_id)
  SELECT id, tank_id, category, product_name, opened_date_iso, expiry_date_iso, price_paid, notes, created_at, is_archived, supplier_id, source_url, expense_category_id FROM tank_supplies;
DROP TABLE tank_supplies;
ALTER TABLE tank_supplies_new RENAME TO tank_supplies;
