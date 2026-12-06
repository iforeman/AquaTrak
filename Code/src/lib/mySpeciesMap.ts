import type { FishSpecies, Plant } from "./catalog";
import type { MySpecies } from "./repos/mySpecies";

export function toFish(row: MySpecies): FishSpecies {
  return {
    name: row.name,
    slug: row.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
    scientificName: row.scientific_name ?? null,
    group: row.kind === "invert" ? "invert-mine" : "mine",
    careLevel: row.care_level ?? "",
    diet: row.diet ?? "",
    origin: row.origin ?? "",
    temperament: row.temperament ?? "",
    swimZone: row.swim_zone ?? "mid",
    maxSizeCm: row.max_size_cm ?? null,
    tempMinC: row.temp_min_c ?? null,
    tempMaxC: row.temp_max_c ?? null,
    phMin: row.ph_min ?? null,
    phMax: row.ph_max ?? null,
    ghMin: row.gh_min ?? null,
    ghMax: row.gh_max ?? null,
    khMin: row.kh_min ?? null,
    khMax: row.kh_max ?? null,
    tankMinL: row.min_tank_l ?? null,
    isPredator: false,
    isFinNipper: false,
    isShoaling: (row.group_min ?? 0) > 1,
    minGroupSize: row.group_min ?? null,
    maxGroupSize: null,
    bioPoints: null,
    bioloadFactor: null,
    compatibilityScore: null,
    warningNotes: "",
    source: "mine",
    image: row.photo_data ?? undefined,
  };
}

export function toPlant(row: MySpecies): Plant {
  return {
    name: row.name,
    scientific: row.scientific_name ?? undefined,
    placement: row.placement ?? undefined,
    lighting: row.light ?? undefined,
    growthRate: row.growth ?? undefined,
    co2: row.co2_required == null ? undefined : !!row.co2_required,
    careLevel: row.care_level ?? undefined,
    maxHeightCm: row.max_size_cm ?? undefined,
    category: "mine",
    tempMinC: row.temp_min_c ?? undefined,
    tempMaxC: row.temp_max_c ?? undefined,
    phMin: row.ph_min ?? undefined,
    phMax: row.ph_max ?? undefined,
    image: row.photo_data ?? undefined,
    sections: [{ heading: "Notes", paragraphs: [row.notes], items: [] }],
    faq: [],
  };
}
