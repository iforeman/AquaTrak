-- 0017: Nyagua's extra readings, all mg/l except salinity (ppt). Nullable: a test not taken stays NULL.
ALTER TABLE water_readings ADD COLUMN iron REAL;
ALTER TABLE water_readings ADD COLUMN calcium REAL;
ALTER TABLE water_readings ADD COLUMN magnesium REAL;
ALTER TABLE water_readings ADD COLUMN copper REAL;
ALTER TABLE water_readings ADD COLUMN oxygen REAL;
ALTER TABLE water_readings ADD COLUMN salinity REAL;
ALTER TABLE water_readings ADD COLUMN iodine REAL;
