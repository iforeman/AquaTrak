-- 0009: T42 — supplies cost + provenance.
-- Additive only: three new (nullable) columns on tank_supplies so food, treatments and
-- test kits carry what they cost, the shop they came from and where they were bought.
-- Nothing is renamed or reordered, so already-migrated user DBs and the sample seed keep
-- their data intact. A blank price / supplier / source / category is stored as NULL.
ALTER TABLE tank_supplies ADD COLUMN supplier_id          INTEGER;
ALTER TABLE tank_supplies ADD COLUMN source_url           TEXT;
ALTER TABLE tank_supplies ADD COLUMN expense_category_id  INTEGER;
