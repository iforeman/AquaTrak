-- 0006: test kit definitions for the strip-reading prompt.
-- One row per test kit (e.g. "API Freshwater Master Test"). `pads_json` holds the
-- ordered pad list; each pad carries its colour->value scale so the vision prompt
-- can match pads to the parameters to read. `id` is a stable key, `name` the kit's
-- label, `created_at` an ISO-8601 timestamp set by the repo, not the migration.
CREATE TABLE IF NOT EXISTS strip_kits (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  pads_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
