-- 0022: the equipment rework. specs_json holds the type's own metric fields (flow rate, wattage, channels ...),
-- trackers_json its maintenance and replacement trackers ([{key,interval_days,weekday,last_done_iso}]), and store
-- says which shelf an unassigned item (tank_id NULL) sits on: 'storeroom' or 'pantry' (ignored while tank_id is
-- set). The defaults fill the rows already on file: no fields yet, default trackers, the Storeroom.
ALTER TABLE tank_equipment ADD COLUMN specs_json TEXT DEFAULT '{}';
ALTER TABLE tank_equipment ADD COLUMN trackers_json TEXT DEFAULT '[]';
ALTER TABLE tank_equipment ADD COLUMN store TEXT DEFAULT 'storeroom';
