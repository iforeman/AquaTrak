-- 0012: tank detail fields.
-- Additive only: 18 new nullable columns on tanks, so a tank created or stored
-- before this migration keeps working with every new value NULL. No rename or
-- reorder, so existing user DBs and the sample seed keep their data intact.
ALTER TABLE tanks ADD COLUMN tank_type TEXT;
ALTER TABLE tanks ADD COLUMN shape TEXT;
ALTER TABLE tanks ADD COLUMN status TEXT;
ALTER TABLE tanks ADD COLUMN setup_date TEXT;
ALTER TABLE tanks ADD COLUMN supplier_id INTEGER;
ALTER TABLE tanks ADD COLUMN price REAL;
ALTER TABLE tanks ADD COLUMN floor_type TEXT;
ALTER TABLE tanks ADD COLUMN substrate_height_cm REAL;
ALTER TABLE tanks ADD COLUMN dims_json TEXT;
ALTER TABLE tanks ADD COLUMN vol_total_litres REAL;
ALTER TABLE tanks ADD COLUMN vol_real_litres REAL;
ALTER TABLE tanks ADD COLUMN vol_useful_litres REAL;
ALTER TABLE tanks ADD COLUMN target_ph REAL;
ALTER TABLE tanks ADD COLUMN target_gh REAL;
ALTER TABLE tanks ADD COLUMN target_kh REAL;
ALTER TABLE tanks ADD COLUMN target_temp REAL;
ALTER TABLE tanks ADD COLUMN description TEXT;
ALTER TABLE tanks ADD COLUMN notes TEXT;
