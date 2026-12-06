-- 36-breed-01: what the breeding reports need (species, put away, recovery, growth, culling prices, sexing, BAP, project money).
ALTER TABLE breeding_projects ADD COLUMN species_slug TEXT;
ALTER TABLE breeding_projects ADD COLUMN archived_at TEXT;
ALTER TABLE breeding_projects ADD COLUMN completed_date TEXT;

ALTER TABLE spawning_events ADD COLUMN parent_recovery_days INTEGER;
ALTER TABLE spawning_events ADD COLUMN parent_recovery_notes TEXT;

ALTER TABLE culling_distribution_logs ADD COLUMN trait TEXT;
ALTER TABLE culling_distribution_logs ADD COLUMN unit_price REAL CHECK (unit_price IS NULL OR unit_price >= 0);
ALTER TABLE culling_distribution_logs ADD COLUMN payment_type TEXT CHECK (payment_type IS NULL OR payment_type IN ('Cash','Store_Credit','Trade','None'));

ALTER TABLE budget_entries ADD COLUMN breeding_project_id TEXT;

ALTER TABLE specimen_photos ADD COLUMN sex TEXT CHECK (sex IS NULL OR sex IN ('male','female'));

CREATE TABLE fry_growth_logs (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES clutches_batches(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  avg_length_mm REAL,
  sample_size INTEGER,
  count_estimate INTEGER,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_fry_growth_logs_batch ON fry_growth_logs(batch_id);

CREATE TABLE species_sexing (
  slug TEXT PRIMARY KEY,
  male_traits TEXT,
  female_traits TEXT,
  notes TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE bap_submissions (
  project_id TEXT PRIMARY KEY REFERENCES breeding_projects(id) ON DELETE CASCADE,
  club_name TEXT,
  member_name TEXT,
  member_number TEXT,
  class_category TEXT,
  points_claimed INTEGER,
  fry_count_60d INTEGER,
  fry_age_days INTEGER,
  witness_name TEXT,
  witness_date TEXT,
  submitted_date TEXT,
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Submitted','Approved')),
  notes TEXT,
  updated_at TEXT NOT NULL
);
