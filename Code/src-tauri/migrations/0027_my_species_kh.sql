-- 0027: KH for My species (GH has been there since 0021), so a fish or invertebrate added in the Aquadex can carry
-- both hardness ranges, entered by hand in German degrees.
ALTER TABLE my_species ADD COLUMN kh_min REAL;
ALTER TABLE my_species ADD COLUMN kh_max REAL;
