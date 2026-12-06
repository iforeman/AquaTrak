-- 0031: a breeding project keeps the species' scientific name beside its common name (species_name).
-- Additive: existing projects get NULL and can fill it in on the project page.
ALTER TABLE breeding_projects ADD COLUMN scientific_name TEXT;
