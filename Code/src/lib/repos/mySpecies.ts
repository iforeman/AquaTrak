import { getDb } from "../db";
import fishJson from "../../data/vendor/fish.json";
import plantJson from "../../data/vendor/plants.json";

export interface MySpecies {
  id: number;
  kind: string;
  name: string;
  scientific_name: string | null;
  other_names: string | null;
  family: string | null;
  origin: string | null;
  notes: string;
  max_size_cm: number | null;
  ph_min: number | null;
  ph_max: number | null;
  gh_min: number | null;
  gh_max: number | null;
  kh_min: number | null;
  kh_max: number | null;
  temp_min_c: number | null;
  temp_max_c: number | null;
  tds_min: number | null;
  tds_max: number | null;
  swim_zone: string | null;
  temperament: string | null;
  care_level: string | null;
  diet: string | null;
  min_tank_l: number | null;
  group_min: number | null;
  lifespan_years: string | null;
  placement: string | null;
  light: string | null;
  growth: string | null;
  co2_required: number | null;
  photo_data: string | null;
  created_at: string;
  updated_at: string;
}

export type MySpeciesInput = Partial<Omit<MySpecies, "created_at" | "updated_at">> & {
  kind: string;
  name: string;
};

const VENDOR_NAMES: string[] = [
  ...((fishJson as unknown as { name?: string; species?: string }[]).flatMap(
    (f) => [f.name, f.species].map((n) => n?.toLowerCase()),
  )),
  ...((plantJson as unknown as { name?: string }[]).map((p) => p.name?.toLowerCase())),
].filter((n): n is string => !!n);

function assertNoNameClash(name: string): void {
  const n = name.toLowerCase();
  if (VENDOR_NAMES.includes(n)) {
    throw new Error("A species with this name is already in the Aquadex");
  }
}

const LEGACY_APP = "AquaTrakV2";

export interface MySpeciesFile {
  app: "AquaTrak";
  kind: "my_species";
  version: 1;
  species: MySpecies[];
}

export const mySpeciesRepo = {
  async list(): Promise<MySpecies[]> {
    const db = await getDb();
    return db.select<MySpecies[]>(
      "SELECT * FROM my_species ORDER BY name COLLATE NOCASE",
    );
  },

  async get(id: number): Promise<MySpecies | undefined> {
    const db = await getDb();
    const [row] = await db.select<MySpecies[]>(
      "SELECT * FROM my_species WHERE id = $1",
      [id],
    );
    return row;
  },

  async save(input: MySpeciesInput): Promise<number> {
    const db = await getDb();
    assertNoNameClash(input.name);

    const notes = input.notes ?? "";
    const values: (string | number | null)[] = [
      input.kind ?? "",
      input.name ?? "",
      input.scientific_name ?? null,
      input.other_names ?? null,
      input.family ?? null,
      input.origin ?? null,
      notes,
      input.max_size_cm ?? null,
      input.ph_min ?? null,
      input.ph_max ?? null,
      input.gh_min ?? null,
      input.gh_max ?? null,
      input.temp_min_c ?? null,
      input.temp_max_c ?? null,
      input.tds_min ?? null,
      input.tds_max ?? null,
      input.swim_zone ?? null,
      input.temperament ?? null,
      input.care_level ?? null,
      input.diet ?? null,
      input.min_tank_l ?? null,
      input.group_min ?? null,
      input.lifespan_years ?? null,
      input.placement ?? null,
      input.light ?? null,
      input.growth ?? null,
      input.co2_required ?? null,
      input.photo_data ?? null,
      input.kh_min ?? null,
      input.kh_max ?? null,
    ];

    if (input.id != null) {
      const set =
        "kind = $1, name = $2, scientific_name = $3, other_names = $4, " +
        "family = $5, origin = $6, notes = $7, max_size_cm = $8, ph_min = $9, " +
        "ph_max = $10, gh_min = $11, gh_max = $12, temp_min_c = $13, temp_max_c = $14, " +
        "tds_min = $15, tds_max = $16, swim_zone = $17, temperament = $18, care_level = $19, " +
        "diet = $20, min_tank_l = $21, group_min = $22, lifespan_years = $23, placement = $24, " +
        "light = $25, growth = $26, co2_required = $27, photo_data = $28, kh_min = $29, kh_max = $30, updated_at = $31";
      await db.execute(
        `UPDATE my_species SET ${set} WHERE id = $32`,
        [...values, new Date().toISOString(), input.id],
      );
      return input.id;
    }

    const now = new Date().toISOString();
    const cols =
      "(kind, name, scientific_name, other_names, family, origin, notes, " +
      "max_size_cm, ph_min, ph_max, gh_min, gh_max, temp_min_c, temp_max_c, " +
      "tds_min, tds_max, swim_zone, temperament, care_level, diet, min_tank_l, " +
      "group_min, lifespan_years, placement, light, growth, co2_required, photo_data, " +
      "kh_min, kh_max, created_at, updated_at)";
    const insertParams = [...values, now, now];
    const qmarks = insertParams.map((_, i) => `$${i + 1}`).join(", ");
    const res = await db.execute(
      `INSERT INTO my_species ${cols} VALUES (${qmarks})`,
      insertParams,
    );
    return Number(res.lastInsertId);
  },

  async exportAll(): Promise<MySpeciesFile> {
    return { app: "AquaTrak", kind: "my_species", version: 1, species: await this.list() };
  },

  async importAll(json: unknown, mode: "skip" | "replace"): Promise<{ added: number; replaced: number; skipped: number }> {
    const f = json as Partial<MySpeciesFile> | null;
    if (!f || (f.app !== "AquaTrak" && String(f.app) !== LEGACY_APP) || f.kind !== "my_species" || !Array.isArray(f.species)) {
      throw new Error("Not an AquaTrak My species file");
    }
    const existing = new Map((await this.list()).map((r) => [r.name.toLowerCase(), r.id]));
    const out = { added: 0, replaced: 0, skipped: 0 };
    for (const row of f.species) {
      if (!row?.name || !row.kind) { out.skipped++; continue; }
      const { id: _id, created_at: _c, updated_at: _u, ...rest } = row;
      const have = existing.get(row.name.toLowerCase());
      if (VENDOR_NAMES.includes(row.name.toLowerCase()) || (have != null && mode === "skip")) { out.skipped++; continue; }
      const id = await this.save({ ...rest, id: have });
      existing.set(row.name.toLowerCase(), id);
      if (have != null) out.replaced++; else out.added++;
    }
    return out;
  },

  async remove(id: number): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM my_species WHERE id = $1", [id]);
  },
};
