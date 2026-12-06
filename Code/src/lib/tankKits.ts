import { getDb } from "./db";
import type { CustomKit } from "./types";

export interface Tank {
  id: string;
  brand: string;
  model: string;
  litres: number;
  us_gallons: number;
  imperial_gallons: number;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  shape: string;
  footprint_cm2: number;
  bioload_tier: string;
  max_bioload_points: number;
  stocking_guidance: string;
  allow_shrimp: number; // 0/1
  allow_small_schooling: number; // 0/1
  allow_dwarf_cichlids: number; // 0/1
  allow_large_cichlids: number; // 0/1
  allow_predators: number; // 0/1
  market_availability: string;
  kit_includes: string;
}

export function volumeLitres(widthCm: number, depthCm: number, heightCm: number): number {
  return Math.round((widthCm * depthCm * heightCm) / 1000 * 10) / 10;
}

function customKitToTank(row: CustomKit): Tank {
  return {
    id: row.kit_id,
    brand: row.brand,
    model: row.model,
    litres: row.litres,
    us_gallons: row.us_gallons,
    imperial_gallons: row.imperial_gallons,
    width_cm: row.width_cm,
    depth_cm: row.depth_cm,
    height_cm: row.height_cm,
    shape: "rectangular",
    footprint_cm2: row.footprint_cm2,
    bioload_tier: row.bioload_tier,
    max_bioload_points: 0,
    stocking_guidance: row.stocking_guidance,
    allow_shrimp: row.allow_shrimp,
    allow_small_schooling: row.allow_small_schooling,
    allow_dwarf_cichlids: row.allow_dwarf_cichlids,
    allow_large_cichlids: row.allow_large_cichlids,
    allow_predators: row.allow_predators,
    market_availability: row.market_availability,
    kit_includes: row.kit_includes,
  };
}

export async function findTank(id: string): Promise<Tank | null> {
  const db = await getDb();
  const rows = await db.select<CustomKit[]>("SELECT * FROM custom_kits WHERE kit_id = $1", [id]);
  return rows[0] ? customKitToTank(rows[0]) : null;
}
