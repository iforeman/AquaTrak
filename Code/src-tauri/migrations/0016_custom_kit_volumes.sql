-- 0016: a tank on a custom kit made before 0012 never got vol_total_litres, so the Aquariums list and header (which
-- now read the tank's own volume) showed "No size set". Fill only missing volumes from the tank's kit.
UPDATE tanks SET vol_total_litres = (SELECT litres FROM custom_kits WHERE kit_id = tanks.tank_kit_id) WHERE vol_total_litres IS NULL AND tank_kit_id IN (SELECT kit_id FROM custom_kits);
