import { getDb, type Stmt } from "../db";
import type { CustomKit } from "../types";

export interface CustomKitInput {
  brand: string;
  model: string;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  litres?: number;
}

export const kitsRepo = {
  async createCustom(input: CustomKitInput): Promise<CustomKit> {
    const db = await getDb();
    const { kit, stmt } = kitsRepo.buildCustom(input);
    await db.execute(stmt.sql, stmt.params);
    const result = await db.select<CustomKit[]>(
      "SELECT * FROM custom_kits WHERE kit_id = $1",
      [kit.kit_id]
    );
    const row = result[0];
    if (!row) throw new Error("Kit was not saved");
    return row;
  },

  buildCustom(input: CustomKitInput): { kit: CustomKit; stmt: Stmt } {
    const litres =
      input.litres != null
        ? Math.round(input.litres * 10) / 10
        : Math.round((input.width_cm * input.depth_cm * input.height_cm) / 1000 * 10) / 10;
    const us_gallons = Math.round((litres / 3.785411784) * 100) / 100;
    const imperial_gallons = Math.round((litres / 4.54609) * 100) / 100;
    const footprint_cm2 = Math.round(input.width_cm) * Math.round(input.depth_cm);

    const kit: CustomKit = {
      kit_id: crypto.randomUUID(),
      brand: input.brand,
      model: input.model,
      brand_key: slug(input.brand),
      model_key: slug(input.model),
      litres,
      us_gallons,
      imperial_gallons,
      width_cm: Math.round(input.width_cm),
      depth_cm: Math.round(input.depth_cm),
      height_cm: Math.round(input.height_cm),
      footprint_cm2,
      bioload_tier: "medium",
      max_small_fish_conservative: 0,
      stocking_guidance: "",
      allow_shrimp: 0,
      allow_small_schooling: 0,
      allow_dwarf_cichlids: 0,
      allow_large_cichlids: 0,
      allow_predators: 0,
      market_availability: "",
      kit_includes: "",
    };

    const stmt: Stmt = {
      sql: `INSERT INTO custom_kits
        (kit_id, brand, model, brand_key, model_key, litres, us_gallons, imperial_gallons,
         width_cm, depth_cm, height_cm, footprint_cm2, bioload_tier,
         max_small_fish_conservative, stocking_guidance, allow_shrimp, allow_small_schooling,
         allow_dwarf_cichlids, allow_large_cichlids, allow_predators, market_availability,
         kit_includes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)`,
      params: [
        kit.kit_id,
        kit.brand,
        kit.model,
        kit.brand_key,
        kit.model_key,
        kit.litres,
        kit.us_gallons,
        kit.imperial_gallons,
        kit.width_cm,
        kit.depth_cm,
        kit.height_cm,
        kit.footprint_cm2,
        kit.bioload_tier,
        kit.max_small_fish_conservative,
        kit.stocking_guidance,
        kit.allow_shrimp,
        kit.allow_small_schooling,
        kit.allow_dwarf_cichlids,
        kit.allow_large_cichlids,
        kit.allow_predators,
        kit.market_availability,
        kit.kit_includes,
      ],
    };
    return { kit, stmt };
  },

  async updateSize(
    kitId: string,
    s: { width_cm: number; depth_cm: number; height_cm: number; litres: number },
  ): Promise<CustomKit> {
    const db = await getDb();

    const width = Math.round(s.width_cm);
    const depth = Math.round(s.depth_cm);
    const height = Math.round(s.height_cm);
    const litres = Math.round(s.litres * 10) / 10;
    const us_gallons = Math.round((litres / 3.785411784) * 100) / 100;
    const imperial_gallons = Math.round((litres / 4.54609) * 100) / 100;
    const footprint_cm2 = width * depth;

    await db.execute(
      `UPDATE custom_kits
        SET width_cm = $1, depth_cm = $2, height_cm = $3,
            footprint_cm2 = $4, litres = $5, us_gallons = $6, imperial_gallons = $7
      WHERE kit_id = $8`,
      [width, depth, height, footprint_cm2, litres, us_gallons, imperial_gallons, kitId]
    );

    const result = await db.select<CustomKit[]>(
      "SELECT * FROM custom_kits WHERE kit_id = $1",
      [kitId]
    );
    const row = result[0];
    if (!row) throw new Error("Kit was not found");
    return row;
  },
};

function slug(s: string): string {
  const v = s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return v || "unknown";
}
