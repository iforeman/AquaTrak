-- One row per species that has an installed care-guide photo. Populated by the
-- TS loader (repos/speciesImages.ts) after the Tauri command copies the bundle
-- from the resource dir into the app-data dir. `file`/`thumb` are basenames
-- inside <app-data>/species-images; `alt` is a human-readable caption;
-- `installed_at` is an ISO-8601 timestamp set by the loader, not the migration.
CREATE TABLE IF NOT EXISTS species_images (
  slug TEXT PRIMARY KEY,
  file TEXT NOT NULL,
  thumb TEXT,
  alt TEXT NOT NULL,
  source TEXT NOT NULL,
  installed_at TEXT NOT NULL
);
