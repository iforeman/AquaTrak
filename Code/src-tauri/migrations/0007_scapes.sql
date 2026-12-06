-- 0007: a tank's aquascape layout.
-- One row per tank. `json` holds the placed-element list (rocks, driftwood, plants,
-- substrate, decor) the layout canvas is built from; `updated_at` is an ISO-8601
-- timestamp the repo stamps on every save, not the schema.
CREATE TABLE IF NOT EXISTS scapes (
  tank_id TEXT PRIMARY KEY,
  json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
