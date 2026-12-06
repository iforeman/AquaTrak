-- 0020: male and female counts (qty stays the total; the rest are unsexed) and a device quantity.
ALTER TABLE stock ADD COLUMN male_qty INTEGER;
ALTER TABLE stock ADD COLUMN female_qty INTEGER;
ALTER TABLE tank_equipment ADD COLUMN qty INTEGER NOT NULL DEFAULT 1;
