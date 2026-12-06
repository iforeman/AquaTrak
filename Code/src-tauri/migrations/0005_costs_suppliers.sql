-- 0005: T41 — equipment cost tracking + supplier / livestock-removal reference data.
-- One file for all of T41 (supplier contact fields and purchased_iso folded in before
-- any user DB applied it).
-- Additive only: new reference tables + new (nullable) cost/provenance columns on the
-- three inventory tables. Nothing is renamed or reordered, so already-migrated user DBs
-- and the sample seed keep their data intact.

-- A shop / retailer the user buys from. `hidden` soft-deletes it from the picker so a
-- cost row can still point at it; a hard delete is only for rows nothing references.
CREATE TABLE IF NOT EXISTS suppliers (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  address    TEXT,
  address_line2 TEXT,
  postal_code   TEXT,
  city          TEXT,
  country       TEXT,
  phone         TEXT,
  email         TEXT,
  url        TEXT,
  contact    TEXT,
  notes      TEXT,
  hidden     INTEGER NOT NULL DEFAULT 0,   -- INTEGER-boolean soft delete
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Reference list of cost buckets. Seeded; the user may add their own (UNIQUE name).
CREATE TABLE IF NOT EXISTS expense_categories (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  sort INTEGER NOT NULL DEFAULT 0
);

-- Reasons an item left the system. `applies_to` scopes a reason to a domain so the right
-- list shows for the right screen. The screen maps blank -> "Other".
CREATE TABLE IF NOT EXISTS removal_reasons (
  id         INTEGER PRIMARY KEY,
  applies_to TEXT NOT NULL,   -- 'fauna' | 'flora' | 'equipment'
  name       TEXT NOT NULL,
  sort       INTEGER NOT NULL DEFAULT 0
);

-- The removal / disposal ledger: a fish or plant that died/was rehomed, or a piece of
-- equipment that is retired/disposed of. `item_ref` keys the domain (species key, plant
-- key, or equipment id); `reason_id` points at removal_reasons. `tank_id` is null for a
-- disposal that isn't tied to one tank.
CREATE TABLE IF NOT EXISTS removals (
  id          INTEGER PRIMARY KEY,
  tank_id     TEXT,                    -- the tank the item left; null for a global disposal
  item_type   TEXT NOT NULL,          -- 'fauna' | 'flora' | 'equipment'
  item_ref    TEXT,                   -- species key / plant key / equipment id of the removed item
  name        TEXT,                   -- human label (e.g. the species name) for display
  quantity    INTEGER NOT NULL DEFAULT 1,
  reason_id   INTEGER,                -- -> removal_reasons.id
  note        TEXT,                   -- optional free text from the remove dialog
  removed_iso TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

-- T41.1: optional cost / provenance fields onto the three inventory tables. Nullable so
-- existing rows and the sample seed (which may omit them) stay valid; the editors fill them.
ALTER TABLE tank_equipment ADD COLUMN brand               TEXT;
ALTER TABLE tank_equipment ADD COLUMN model               TEXT;
ALTER TABLE tank_equipment ADD COLUMN serial_no           TEXT;
ALTER TABLE tank_equipment ADD COLUMN watts                REAL;
ALTER TABLE tank_equipment ADD COLUMN hours_per_day        REAL;
ALTER TABLE tank_equipment ADD COLUMN warranty_until_iso   TEXT;
ALTER TABLE tank_equipment ADD COLUMN supplier_id          INTEGER;
ALTER TABLE tank_equipment ADD COLUMN source_url           TEXT;
ALTER TABLE tank_equipment ADD COLUMN expense_category_id  INTEGER;

ALTER TABLE stock ADD COLUMN unit_cost           REAL;   -- null = cost not entered
ALTER TABLE stock ADD COLUMN supplier_id          INTEGER;
ALTER TABLE stock ADD COLUMN source_url           TEXT;
ALTER TABLE stock ADD COLUMN expense_category_id  INTEGER;
ALTER TABLE stock ADD COLUMN purchased_iso        TEXT;

ALTER TABLE plant_stock ADD COLUMN unit_cost           REAL;   -- null = cost not entered
ALTER TABLE plant_stock ADD COLUMN supplier_id          INTEGER;
ALTER TABLE plant_stock ADD COLUMN source_url           TEXT;
ALTER TABLE plant_stock ADD COLUMN expense_category_id  INTEGER;
ALTER TABLE plant_stock ADD COLUMN purchased_iso        TEXT;

-- Seed the two reference lists. Idempotent via OR IGNORE (UNIQUE name on expense_categories;
-- removal_reasons is a fixed list so a plain INSERT is fine for a one-time migration).
INSERT OR IGNORE INTO expense_categories (name, sort) VALUES
  ('Equipment', 1),
  ('Livestock', 2),
  ('Plants', 3),
  ('Food', 4),
  ('Treatments & conditioners', 5),
  ('Electricity', 6),
  ('Maintenance', 7),
  ('Other', 8);

INSERT OR IGNORE INTO removal_reasons (applies_to, name, sort) VALUES
  ('fauna', 'Deceased', 1),
  ('fauna', 'Deceased - disease', 2),
  ('fauna', 'Rehomed / sold', 3),
  ('fauna', 'Returned to shop', 4),
  ('fauna', 'Moved to another tank', 5),
  ('fauna', 'Other', 6),
  ('flora', 'Died / melted', 1),
  ('flora', 'Trimmed out / overgrown', 2),
  ('flora', 'Moved to another tank', 3),
  ('flora', 'Given away / sold', 4),
  ('flora', 'Other', 5),
  ('equipment', 'Broken / failed', 1),
  ('equipment', 'Replaced / upgraded', 2),
  ('equipment', 'Sold / given away', 3),
  ('equipment', 'Moved to another tank', 4),
  ('equipment', 'Other', 5);
