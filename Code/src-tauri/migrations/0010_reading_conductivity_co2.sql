-- 0010: add conductivity + co2 to water readings.
-- Additive only: two new (nullable) columns on water_readings, so a blank
-- value stores as NULL ("not measured"). No rename or reorder, so existing
-- user DBs and the sample seed keep their data intact.
ALTER TABLE water_readings ADD COLUMN conductivity REAL;
ALTER TABLE water_readings ADD COLUMN co2 REAL;
