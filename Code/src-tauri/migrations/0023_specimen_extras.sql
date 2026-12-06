-- 0023 (23-issues-04): extra Aquadex photos and edits to any Aquadex species.
-- specimen_photos: more pictures of a species, by its Aquadex slug; photo_path is a content-addressed WebP under
-- the app-data images/ folder (add_specimen_photo converts every picture to WebP).
-- specimen_edits: the user's own values over a catalogue, plant or AquaDex species (a JSON object of the changed
-- fields only); deleting the row puts the catalogue values back.
CREATE TABLE IF NOT EXISTS specimen_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL, photo_path TEXT NOT NULL, caption TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_specimen_photos_slug ON specimen_photos (slug);
CREATE TABLE IF NOT EXISTS specimen_edits (
  slug TEXT PRIMARY KEY, fields_json TEXT NOT NULL, updated_at TEXT NOT NULL
);
