CREATE INDEX IF NOT EXISTS idx_care_tasks_tank ON care_tasks(tank_id);
CREATE INDEX IF NOT EXISTS idx_tank_equipment_tank ON tank_equipment(tank_id);
CREATE INDEX IF NOT EXISTS idx_tank_supplies_tank ON tank_supplies(tank_id);
