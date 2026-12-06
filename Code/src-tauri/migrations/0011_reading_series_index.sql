-- T74: a covering index backs the chart series query (one tank, date range). The
-- leading (tank_id, date_iso, id) drives the WHERE tank_id = ? AND date_iso >= ?
-- ORDER BY date_iso, id; the trailing parameter columns are covering, so each row
-- is read straight from the index.
CREATE INDEX IF NOT EXISTS idx_readings_series ON water_readings(tank_id, date_iso, id, nitrite, nitrate, ph, gh, kh, conductivity, co2, ammonia, temperature, tds);
