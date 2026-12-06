CREATE TABLE IF NOT EXISTS tanks (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, tank_kit_id TEXT NOT NULL,
  plants TEXT NOT NULL, is_quarantine INTEGER NOT NULL, is_breeding INTEGER NOT NULL,
  filtration_config TEXT, ledger_enabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stock (
  tank_id TEXT NOT NULL, fish_id TEXT NOT NULL, qty INTEGER NOT NULL,
  juvenile_qty INTEGER NOT NULL DEFAULT 0, is_juvenile INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (tank_id, fish_id)
);
CREATE TABLE IF NOT EXISTS plant_stock (
  tank_id TEXT NOT NULL, plant_id TEXT NOT NULL, qty INTEGER NOT NULL,
  PRIMARY KEY (tank_id, plant_id)
);
CREATE TABLE IF NOT EXISTS custom_kits (
  kit_id TEXT PRIMARY KEY, brand TEXT NOT NULL, model TEXT NOT NULL,
  brand_key TEXT NOT NULL, model_key TEXT NOT NULL, litres INTEGER NOT NULL,
  us_gallons REAL NOT NULL, imperial_gallons REAL NOT NULL,
  width_cm INTEGER NOT NULL, depth_cm INTEGER NOT NULL, height_cm INTEGER NOT NULL,
  footprint_cm2 INTEGER NOT NULL, bioload_tier TEXT NOT NULL,
  max_small_fish_conservative INTEGER NOT NULL, stocking_guidance TEXT NOT NULL,
  allow_shrimp INTEGER NOT NULL, allow_small_schooling INTEGER NOT NULL,
  allow_dwarf_cichlids INTEGER NOT NULL, allow_large_cichlids INTEGER NOT NULL,
  allow_predators INTEGER NOT NULL, market_availability TEXT NOT NULL, kit_includes TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS water_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tank_id TEXT NOT NULL, date_iso TEXT NOT NULL,
  created_at TEXT NOT NULL, ammonia REAL NOT NULL, nitrite REAL NOT NULL, nitrate REAL NOT NULL,
  ph REAL NOT NULL, temperature REAL NOT NULL, fish_count INTEGER NOT NULL,
  fish_deaths INTEGER NOT NULL, algae_level INTEGER NOT NULL,
  gh REAL, kh REAL, tds REAL, phosphate REAL, chlorine REAL
);
CREATE TABLE IF NOT EXISTS care_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tank_id TEXT NOT NULL, task TEXT NOT NULL,
  frequency TEXT NOT NULL, interval_days INTEGER NOT NULL, priority TEXT NOT NULL,
  notes TEXT NOT NULL, size_band TEXT NOT NULL, created_at TEXT NOT NULL, next_due TEXT NOT NULL,
  notification_base_id INTEGER NOT NULL, notification_count INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tank_equipment (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tank_id TEXT NOT NULL, category TEXT NOT NULL,
  name TEXT NOT NULL, purchase_date_iso TEXT, age_months INTEGER, price_paid REAL,
  condition TEXT NOT NULL, notes TEXT NOT NULL, created_at TEXT NOT NULL,
  is_archived INTEGER NOT NULL DEFAULT 0, last_serviced_iso TEXT
);
CREATE TABLE IF NOT EXISTS tank_supplies (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tank_id TEXT NOT NULL, category TEXT NOT NULL,
  product_name TEXT NOT NULL, opened_date_iso TEXT, expiry_date_iso TEXT, price_paid REAL,
  notes TEXT NOT NULL, created_at TEXT NOT NULL, is_archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tank_ledger_events (
  id TEXT PRIMARY KEY, tank_id TEXT NOT NULL, event_type TEXT NOT NULL, occurred_at TEXT NOT NULL,
  title TEXT NOT NULL, subtitle TEXT, payload_json TEXT, photo_path TEXT, note TEXT,
  source_type TEXT, source_id TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_tank_occurred ON tank_ledger_events(tank_id, occurred_at DESC);
