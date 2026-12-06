import { describe, it, expect } from "vitest";
import { toFish, toPlant } from "./mySpeciesMap";
import type { MySpecies } from "./repos/mySpecies";

const baseRow = (over: Partial<MySpecies> = {}): MySpecies => ({
  id: 1,
  kind: "fish",
  name: "My Fancy Fish",
  scientific_name: "Myfancy piscis",
  other_names: null,
  family: null,
  origin: "home",
  notes: "a note",
  max_size_cm: 5,
  ph_min: 6.5,
  ph_max: 7.5,
  gh_min: null,
  gh_max: null,
  kh_min: null,
  kh_max: null,
  temp_min_c: 22,
  temp_max_c: 26,
  tds_min: null,
  tds_max: null,
  swim_zone: null,
  temperament: "Peaceful",
  care_level: "Easy",
  diet: "Omnivore",
  min_tank_l: null,
  group_min: null,
  lifespan_years: null,
  placement: null,
  light: null,
  growth: null,
  co2_required: null,
  photo_data: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  ...over,
});

describe("mySpeciesMap", () => {
  it("maps an invertebrate to the invert-mine group", () => {
    const f = toFish(baseRow({ kind: "invert", name: "My Snail" }));
    expect(f.group).toBe("invert-mine");
    expect(f.name).toBe("My Snail");
    expect(f.source).toBe("mine");
  });

  it("maps a fish to the mine group with its defaults", () => {
    const f = toFish(baseRow());
    expect(f.group).toBe("mine");
    expect(f.swimZone).toBe("mid");
    expect(f.careLevel).toBe("Easy");
    expect(f.diet).toBe("Omnivore");
    expect(f.isPredator).toBe(false);
    expect(f.isFinNipper).toBe(false);
    expect(f.warningNotes).toBe("");
    expect(f.image).toBeUndefined();
    expect(f.isShoaling).toBe(false);
  });

  it("is shoaling only when group_min is over one", () => {
    expect(toFish(baseRow({ group_min: 3 })).isShoaling).toBe(true);
    expect(toFish(baseRow({ group_min: 3 })).minGroupSize).toBe(3);
    expect(toFish(baseRow({ group_min: 1 })).isShoaling).toBe(false);
    expect(toFish(baseRow({ group_min: null })).isShoaling).toBe(false);
  });

  it("maps a plant to category mine with its notes section", () => {
    const p = toPlant(
      baseRow({
        kind: "plant",
        name: "My Plant",
        placement: "Foreground",
        light: "Low",
        growth: "Slow",
        notes: "hardy",
      }),
    );
    expect(p.category).toBe("mine");
    expect(p.name).toBe("My Plant");
    expect(p.placement).toBe("Foreground");
    expect(p.lighting).toBe("Low");
    expect(p.growthRate).toBe("Slow");
    expect(p.sections).toEqual([{ heading: "Notes", paragraphs: ["hardy"], items: [] }]);
    expect(p.faq).toEqual([]);
  });
});

describe("My species hardness (0027)", () => {
  it("carries the GH and KH entered in the form onto the fish", () => {
    const f = toFish(baseRow({ gh_min: 4, gh_max: 12, kh_min: 2, kh_max: 8 }));
    expect([f.ghMin, f.ghMax, f.khMin, f.khMax]).toEqual([4, 12, 2, 8]);
  });
});
