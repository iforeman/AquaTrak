import { describe, it, expect } from "vitest";
import { plantEntry, type PlantImageEntry } from "./plantImages";
import manifest from "../data/vendor/plantImages.json";

describe("plantImages.json manifest", () => {
  const data = manifest as PlantImageEntry[];

  it("is a non-empty array of well-formed entries", () => {
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });

  it("every file is .webp with a known source", () => {
    for (const e of data) {
      expect(typeof e.name).toBe("string");
      expect(e.name.length).toBeGreaterThan(0);
      expect(e.file.endsWith(".webp"), e.file).toBe(true);
      expect(e.source, e.source).toMatch(/^(Wikimedia Commons|Aquariogest atlas|iNaturalist)/);
    }
  });
});

describe("plantEntry", () => {
  it("returns the entry for a known name", () => {
    const e = plantEntry("Java Fern");
    expect(e).toBeDefined();
    expect(e?.file).toBe("java-fern.webp");
  });

  it("returns undefined for an unknown name", () => {
    expect(plantEntry("no-such-plant")).toBeUndefined();
  });
});
