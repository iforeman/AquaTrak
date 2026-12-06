-- One row per tap-water test. A `tap` row is a fresh draw straight off the tap;
-- a `tap_24h` row is the same water after 24h in a container, so the 24-hour
-- test can compare the two and warn when the tap is unstable (pH drift) or free
-- ammonia appears over the 24h. `date_iso` is the draw date (YYYY-MM-DD);
-- `created_at` is an ISO-8601 insertion timestamp set by the repo, not the
-- migration. The numeric params are nullable: a blank field means "not measured".
CREATE TABLE IF NOT EXISTS tap_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  date_iso TEXT NOT NULL,
  ammonia REAL,
  nitrite REAL,
  nitrate REAL,
  ph REAL,
  kh REAL,
  gh REAL,
  created_at TEXT NOT NULL
);
