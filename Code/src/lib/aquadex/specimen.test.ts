import { describe, it, expect } from "vitest";
import { toSpecimen } from "./specimen";
import { aquadexIndex, aquadexInverts } from "./catalog";
import { fishCatalog, plantCatalog } from "../catalog";

describe("toSpecimen — a fish", () => {
  it("builds the Black Neon Tetra specimen", async () => {
    const [idx, fish] = await Promise.all([aquadexIndex(), fishCatalog()]);
    const f = fish.find((x) => x.name === "Black Neon Tetra");
    expect(f).toBeTruthy();
    const e = idx.find((x) => x.category === "fish" && x.commonName === "Black Neon Tetra");
    expect(e).toBeTruthy();

    const s = toSpecimen(e!, { fish: f! });

    expect(s.slug).toBe("black-neon-tetra");
    expect(s.category).toBe("fish");
    expect(s.origin).toBe("catalogue");
    expect(s.name).toBe("Black Neon Tetra");
    expect(s.binomial).toBe("Hyphessobrycon herbertaxelrodi");
    expect(s.family).toBe("Characidae");
    expect(s.order).toBeNull();
    expect(s.waterTypes).toEqual(["freshwater"]);

    expect(s.maxSizeCm).toBe(3.5);
    expect(s.groupMin).toBe(6);
    expect(s.minTankL).toBe(60);
    expect(s.diet).toBe("Omnivore (micro foods)");
    expect(s.habitat).toBe("Mostly South America");
    expect(s.appearance).toBeNull();

    expect(s.easeLabel).toBe("Beginner");
    expect(s.careStars).toBe(1);
    expect(s.temperamentLabel).toBe("Peaceful");
    expect(s.temperamentStars).toBe(1);

    expect(s.personality).toEqual(["Swims: Mid", "Keep in groups of 6+", "Peaceful"]);
    expect(s.careTips).toHaveLength(4);
    expect(s.careTips[0]).toContain("Micro pellets");
    expect(s.careTips[1]).toBe("Good with: Harlequin Rasbora, Peppered Cory, Honey Gourami");
    expect(s.careTips[2]).toBe("Avoid: Large or aggressive fish");
    expect(s.careTips[3]).toContain("groups of at least 6");
    s.careTips.forEach((t) => expect(t.trim().length).toBeGreaterThan(0));

    expect(s.ph).toEqual({ min: 5.5, max: 7.5 });
    expect(s.tempC).toEqual({ min: 22, max: 28 });
    expect(s.gh).toEqual({ min: 5, max: 20 });
    expect(s.ghSource).toBe("genus");
    expect(s.kh).toEqual({ min: 0, max: 10 });
    expect(s.khSource).toBe("estimate");
    expect(s.sg).toBeNull();
    expect(s.texts).toEqual([]);
  });
});

describe("toSpecimen — a plant", () => {
  it("builds the Java Fern specimen", async () => {
    const [idx, plants] = await Promise.all([aquadexIndex(), plantCatalog()]);
    const p = plants.find((x) => x.name === "Java Fern");
    expect(p).toBeTruthy();
    const e = idx.find((x) => x.category === "plant" && x.commonName === "Java Fern");
    expect(e).toBeTruthy();

    const s = toSpecimen(e!, { plant: p! });

    expect(s.slug).toBe("java-fern");
    expect(s.category).toBe("plant");
    expect(s.origin).toBe("plants");
    expect(s.name).toBe("Java Fern");
    expect(s.binomial).toBe("Microsorum pteropus");

    expect(s.maxSizeCm).toBe(35);
    expect(s.placement).toBe("Midground");
    expect(s.co2).toBe(false);
    expect(s.lighting).toBe("Low");
    expect(s.growthRate).toBe("Slow");
    expect(s.diet).toBeNull();
    expect(s.groupMin).toBeNull();
    expect(s.minTankL).toBeNull();

    expect(s.easeLabel).toBe("Beginner");
    expect(s.careStars).toBe(1);
    expect(s.temperamentLabel).toBeNull();
    expect(s.temperamentStars).toBeNull();

    expect(s.personality).toEqual(["Slow grower", "Midground"]);
    expect(s.careTips).toEqual(["Low light", "No CO₂ needed"]);

    expect(s.ph).toEqual({ min: 6, max: 7.5 });
    expect(s.tempC).toEqual({ min: 20, max: 28 });
    expect(s.gh).toBeNull();
    expect(s.kh).toBeNull();
    expect(s.sg).toBeNull();
    expect(s.habitat).toBeNull();
    expect(s.appearance).toBeNull();
    expect(s.texts).toEqual([]);
  });
});

describe("toSpecimen — an invertebrate", () => {
  it("builds the Black Rose Shrimp specimen", async () => {
    const idx = await aquadexIndex();
    const inv = aquadexInverts().find((x) => x.slug === "neocaridina-davidi-black-rose");
    expect(inv).toBeTruthy();
    const e = idx.find((x) => x.slug === "neocaridina-davidi-black-rose");
    expect(e).toBeTruthy();

    const s = toSpecimen(e!, { invert: inv! });

    expect(s.category).toBe("invertebrate");
    expect(s.origin).toBe("aquadex");
    expect(s.name).toBe("Black Rose Shrimp");
    expect(s.binomial).toBe("Neocaridina davidi Black Rose");
    expect(s.order).toBe("Decapoda");
    expect(s.family).toBe("Atyidae");
    expect(s.waterTypes).toEqual(["freshwater"]);

    expect(s.maxSizeCm).toBe(4);
    expect(s.groupMin).toBe(8);
    expect(s.minTankL).toBeNull();
    expect(s.diet).toBe("omnivore");

    expect(s.ph).toEqual({ min: 6, max: 8 });
    expect(s.tempC).toEqual({ min: 18, max: 29 });
    expect(s.gh).toEqual({ min: 4, max: 8 });
    expect(s.kh).toEqual({ min: 3, max: 15 });
    expect(s.sg).toBeNull(); // both ends unknown

    expect(s.personality).toEqual(["Jet-black selectively bred line", "Prolific breeder"]);
    expect(s.careTips).toEqual(["Sponge filter", "No copper fertilisers"]);

    expect(s.appearance).toBe("Uniform deep-ebony body and legs in high grades.");
    expect(s.habitat).toContain("A line-bred form");

    expect(s.texts.map((t) => t.id)).toEqual([
      "sec-identification",
      "sec-habitat",
      "sec-behaviour",
      "sec-sexing",
      "sec-tank_setup",
      "sec-diet",
      "sec-breeding",
      "sec-tank_compatibility",
    ]);
    expect(s.texts[0]!.title).toBe("Appearance");
    expect(s.texts[1]!.title).toBe("Natural Habitat");
    s.texts.forEach((t) => {
      expect(t.id.startsWith("sec-")).toBe(true);
      expect(t.body.length).toBeGreaterThan(0);
    });
  });
});
