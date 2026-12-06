-- 25-issues-06: a water test's time, notes and maintenance event tags (Water Change, Fertilizer Dosed, ...),
-- so the trend charts can mark events next to parameter shifts. All nullable: older tests keep NULL.
ALTER TABLE water_readings ADD COLUMN tested_at TEXT;
ALTER TABLE water_readings ADD COLUMN notes TEXT;
ALTER TABLE water_readings ADD COLUMN tags TEXT;
