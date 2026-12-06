-- 0021: My species, the user's own Aquadex entries. kind is 'fish', 'invert' or 'plant'. photo_data is a small
-- JPEG data URL (the form shrinks it to 600 px).
CREATE TABLE IF NOT EXISTS my_species (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, name TEXT NOT NULL UNIQUE,
  scientific_name TEXT, other_names TEXT, family TEXT, origin TEXT, notes TEXT NOT NULL DEFAULT '',
  max_size_cm REAL, ph_min REAL, ph_max REAL, gh_min REAL, gh_max REAL, temp_min_c REAL, temp_max_c REAL,
  tds_min REAL, tds_max REAL, swim_zone TEXT, temperament TEXT, care_level TEXT, diet TEXT,
  min_tank_l REAL, group_min INTEGER, lifespan_years TEXT, placement TEXT, light TEXT, growth TEXT,
  co2_required INTEGER, photo_data TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
