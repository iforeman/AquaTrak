import { getDb } from "../db";
import type { SpeciesSexing } from "../breeding";
import type { SpecimenPhoto } from "./specimenExtras";

export type SexingPatch = Partial<Pick<SpeciesSexing, "male_traits" | "female_traits" | "notes">>;

export const sexingRepo = {
  async get(slug: string): Promise<SpeciesSexing | undefined> {
    const r = await (await getDb()).select<SpeciesSexing[]>("SELECT * FROM species_sexing WHERE slug = $1", [slug]);
    return r[0];
  },

  async save(slug: string, patch: SexingPatch): Promise<SpeciesSexing> {
    const cur = await this.get(slug);
    const pick = (k: keyof SexingPatch) => (patch[k] !== undefined ? patch[k] : cur?.[k]) ?? null;
    await (await getDb()).execute(
      `INSERT INTO species_sexing (slug, male_traits, female_traits, notes, updated_at) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT(slug) DO UPDATE SET male_traits = excluded.male_traits, female_traits = excluded.female_traits,
         notes = excluded.notes, updated_at = excluded.updated_at`,
      [slug, pick("male_traits"), pick("female_traits"), pick("notes"), new Date().toISOString()],
    );
    return (await this.get(slug))!;
  },

  async photos(slug: string): Promise<{ male: SpecimenPhoto[]; female: SpecimenPhoto[] }> {
    const all = await (await getDb()).select<SpecimenPhoto[]>(
      "SELECT * FROM specimen_photos WHERE slug = $1 AND sex IS NOT NULL ORDER BY id", [slug]);
    return { male: all.filter((p) => p.sex === "male"), female: all.filter((p) => p.sex === "female") };
  },
};
