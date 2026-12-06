-- MIG-11 follow-up: 0011's covering index left out tested_at and the ad-hoc tests added in 0017
-- (iron, calcium, magnesium, copper, oxygen, salinity, iodine; phosphate was never in it). This index
-- replaces it. The key (tank_id, date_iso, tested_at, id) serves both reading queries without a sort:
-- the chart series (oldest first) and the readings list (newest first, which reads it backwards).
-- The trailing columns are every trend parameter, so the series reads straight from the index;
-- parameters with no value in a row cost only a NULL.
CREATE INDEX IF NOT EXISTS idx_readings_by_date ON water_readings(tank_id, date_iso, tested_at, id,
  ph, temperature, ammonia, nitrite, nitrate, gh, kh, tds, conductivity, co2,
  phosphate, iron, calcium, magnesium, copper, oxygen, salinity, iodine);
DROP INDEX IF EXISTS idx_readings_series;
