-- T65: a blank ammonia/nitrite/nitrate/pH/temperature now stores as NULL
-- ("not measured"), so the guide/coach/insights never read an untested value as
-- a real 0. SQLite cannot drop a NOT NULL constraint, so rebuild the table. The
-- INSERT/SELECT preserves every id (ledger source_id points at them); old 0s
-- stay 0 since nobody can tell which were blanks — only genuinely blank fields
-- going forward become NULL.
CREATE TABLE water_readings_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tank_id TEXT NOT NULL, date_iso TEXT NOT NULL,
  created_at TEXT NOT NULL, ammonia REAL, nitrite REAL, nitrate REAL, ph REAL, temperature REAL,
  fish_count INTEGER NOT NULL, fish_deaths INTEGER NOT NULL, algae_level INTEGER NOT NULL,
  gh REAL, kh REAL, tds REAL, phosphate REAL, chlorine REAL
);
INSERT INTO water_readings_new (id, tank_id, date_iso, created_at, ammonia, nitrite, nitrate, ph, temperature, fish_count, fish_deaths, algae_level, gh, kh, tds, phosphate, chlorine)
  SELECT id, tank_id, date_iso, created_at, ammonia, nitrite, nitrate, ph, temperature, fish_count, fish_deaths, algae_level, gh, kh, tds, phosphate, chlorine FROM water_readings;
DROP TABLE water_readings;
ALTER TABLE water_readings_new RENAME TO water_readings;
