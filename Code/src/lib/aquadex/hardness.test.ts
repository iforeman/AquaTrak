import { describe, it, expect } from "vitest";
import { HARDNESS, toSpecimen } from "./specimen";
import { aquadexIndex, aquadexInverts } from "./catalog";
import { fishCatalog } from "../catalog";
import { toFish } from "../mySpeciesMap";
import { gaugesFor, SOURCE_LABEL } from "../../components/aquadex/WaterGauges";
import hardness from "../../data/aquadex/hardness.json";
import list from "../../data/aquadex/hardness-list.md?raw";

const SOURCES = ["fishbase", "sealifebase", "genus", "keeping guide", "reef standard", "estimate"];

describe("hardness.json", () => {
  it("names its sources", () => {
    expect(hardness.source).toMatch(/FishBase/);
    expect(hardness.source).toMatch(/KH estimated from pH/);
  });

  it("every record is a sane range with a known source", () => {
    for (const [k, h] of Object.entries(HARDNESS)) {
      if (h.ghSource) {
        expect(SOURCES, k).toContain(h.ghSource);
        expect(h.ghMin!, k).toBeLessThanOrEqual(h.ghMax!);
        expect(h.ghMin!, k).toBeGreaterThan(0);
        if (h.ghSource === "reef standard") expect([h.ghMin, h.ghMax], k).toEqual([345, 375]);
        else expect(h.ghMax!, k).toBeLessThanOrEqual(40);
      }
      if (h.khSource) {
        expect(SOURCES, k).toContain(h.khSource);
        expect(h.khMin!, k).toBeLessThan(h.khMax!);
        expect(h.khMin!, k).toBeGreaterThanOrEqual(0);
        expect(h.khMax!, k).toBeLessThanOrEqual(20);
      }
      expect(SOURCE_LABEL[h.ghSource ?? "estimate"], k).toBeTruthy();
    }
  });
});

describe("every fish and invertebrate page has GH and KH", async () => {
  const [idx, fish] = await Promise.all([aquadexIndex(), fishCatalog()]);
  const vendor = fish.filter((f) => !f.source || f.source !== "mine");

  it("every catalogue fish and catalogue invertebrate", () => {
    let n = 0;
    for (const f of vendor) {
      const e = idx.find((x) => x.origin === "catalogue" && x.commonName === f.name);
      if (!e) continue;
      const s = toSpecimen(e, { fish: f });
      n++;
      expect(s.kh, f.name).not.toBeNull();
      expect(s.gh, f.name).not.toBeNull();
    }
    expect(n).toBeGreaterThan(750);
  });

  it("every AquaDex invertebrate has GH and KH", () => {
    for (const inv of aquadexInverts()) {
      const e = idx.find((x) => x.origin === "aquadex" && x.slug === inv.slug)!;
      const s = toSpecimen(e, { invert: inv });
      expect(s.kh, inv.slug).not.toBeNull();
      expect(s.gh, inv.slug).not.toBeNull();
    }
  });

  it("keeps the catalogue's own values where it had them", () => {
    const inv = aquadexInverts().find((r) => r.slug === "neocaridina-davidi-black-rose")!;
    const s = toSpecimen(idx.find((x) => x.slug === inv.slug)!, { invert: inv });
    expect(s.gh).toEqual({ min: 4, max: 8 });
    expect(s.kh).toEqual({ min: 3, max: 15 });
    expect(s.ghSource).toBeUndefined();
  });

  it("species FishBase has renamed keep their own range (matched through its synonyms)", () => {
    expect(HARDNESS["Serpae Tetra"]).toMatchObject({ ghMin: 10, ghMax: 25, ghSource: "fishbase" });
    expect(HARDNESS["Rummy-nose Tetra"]?.ghSource).toBe("fishbase");
    expect(hardness.source).toMatch(/FishBase \/ SeaLifeBase v\d+\.\d+ /);
  });

  it("soft-water shrimp read soft, hard-water snails hard", () => {
    expect(HARDNESS["Crystal Red Shrimp"]).toMatchObject({ ghMin: 4, ghMax: 6, khMin: 0, khMax: 2, ghSource: "keeping guide" });
    expect(HARDNESS["Mystery Snail"]).toMatchObject({ ghMin: 8, ghMax: 18, khMin: 5, khMax: 12 });
  });
});

describe("the gauges say where an added range came from", () => {
  it("a FishBase (genus) GH and an estimated KH carry their source", async () => {
    const [idx, fish] = await Promise.all([aquadexIndex(), fishCatalog()]);
    const f = fish.find((x) => x.name === "Black Neon Tetra")!;
    const g = gaugesFor(toSpecimen(idx.find((x) => x.commonName === f.name && x.origin === "catalogue")!, { fish: f }), "C");
    expect(g.find((x) => x.key === "gh")!.source).toBe("genus");
    expect(g.find((x) => x.key === "kh")!.source).toBe("estimate");
    expect(SOURCE_LABEL.estimate).toBe("estimated from pH");
  });
});

describe("the list of what was missing", () => {
  it("counts them and has one row per species", () => {
    expect(list).toMatch(/^# 23-issues-04 — Fish and invertebrates without KH \/ GH \(dH\)/);
    const total = Number(list.match(/(\d+) Aquadex fish and invertebrates had no GH or no KH/)![1]);
    expect(total).toBeGreaterThan(900);
    expect(list.split("\n").filter((l) => /^\| (Fish|Invertebrate[^|·]*) \| [^|]+ \| \*/.test(l))).toHaveLength(total);
  });
});

describe("every fish and invertebrate shows its water hardness, and salinity too for seawater species", () => {
  it("every species has GH and KH gauges with a range; seawater ones also show specific gravity", async () => {
    const [index, fish] = await Promise.all([aquadexIndex(), fishCatalog()]);
    const fishBy = new Map(fish.map((f) => [f.slug || f.name, f]));
    const invertBy = new Map(aquadexInverts().map((r) => [r.slug, r]));
    let n = 0;
    for (const e of index) {
      if (e.category === "plant") continue;
      const src = e.origin === "aquadex" ? { invert: invertBy.get(e.slug) } : { fish: fishBy.get(e.slug) };
      if (!src.invert && !src.fish) continue;
      const g = gaugesFor(toSpecimen(e, src), "C");
      const by = (k: string) => g.find((x) => x.key === k);
      expect(by("gh")?.range, e.commonName).toBeTruthy();
      expect(by("kh")?.range, e.commonName).toBeTruthy();
      if (e.waterTypes.length === 1 && e.waterTypes[0] === "marine") { expect(by("sg"), e.commonName).toBeTruthy(); n++; }
    }
    expect(n).toBe(100);
  });

  it("the Dove Snail, the catalogue's one reef species, is marine with a reef salinity range", async () => {
    const e = (await aquadexIndex()).find((x) => x.commonName === "Dove Snail")!;
    expect(e.waterTypes).toEqual(["marine"]);
    const f = (await fishCatalog()).find((x) => x.name === "Dove Snail")!;
    expect(toSpecimen(e, { fish: f }).sg).toEqual({ min: 1.023, max: 1.026 });
  });
});

describe("My species show the GH and KH entered for them", () => {
  it("a user's own fish page shows its entered ranges, with no source label", () => {
    const f = toFish({ id: 1, kind: "fish", name: "Garden Pond Danio", scientific_name: null, other_names: null, family: null,
      origin: null, notes: "", max_size_cm: null, ph_min: 6.5, ph_max: 7.5, gh_min: 4, gh_max: 12, kh_min: 2, kh_max: 8,
      temp_min_c: null, temp_max_c: null, tds_min: null, tds_max: null, swim_zone: null, temperament: null, care_level: null,
      diet: null, min_tank_l: null, group_min: null, lifespan_years: null, placement: null, light: null, growth: null,
      co2_required: null, photo_data: null, created_at: "", updated_at: "" });
    const e = { slug: f.slug!, category: "fish" as const, origin: "mine" as const, commonName: f.name, scientificName: "",
      otherNames: [], family: null, waterTypes: ["freshwater" as const], ease: null, temperament: null,
      phMin: 6.5, phMax: 7.5, tempMinC: null, tempMaxC: null };
    const g = gaugesFor(toSpecimen(e, { fish: f }), "C");
    expect(g.find((x) => x.key === "gh")).toMatchObject({ range: { min: 4, max: 12 } });
    expect(g.find((x) => x.key === "kh")).toMatchObject({ range: { min: 2, max: 8 } });
    expect(g.find((x) => x.key === "gh")!.source ?? null).toBeNull();
  });
});
