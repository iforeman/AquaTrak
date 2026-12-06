import { describe, it, expect } from "vitest";

const sources = import.meta.glob(["./**/*.{ts,tsx}", "!./**/*.test.*"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const byPath = (file: string) => sources[file];

describe("14-modifications-04 (part 1)", () => {
  it("loads the non-test source tree", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
  });

  it("no source carries the old activeTankId selection", () => {
    const bad = Object.entries(sources)
      .filter(([, src]) => src.includes("activeTankId"))
      .map(([file]) => file);
    expect(bad).toEqual([]);
  });

  it("no source opens a per-plant route (a tank's plants live on /tank/:id/plants)", () => {
    const bad = Object.entries(sources)
      .filter(
        ([, src]) =>
          src.includes("`/plants/${") || src.includes('"/plants/:id"'),
      )
      .map(([file]) => file);
    expect(bad).toEqual([]);
  });

  it("the Specimen spotlight routes to PlantTankPanel and InvertTankPanel, not a 'can't be added' prompt", () => {
    const src = byPath("./components/aquadex/SpecimenSpotlight.tsx");
    expect(src, "SpecimenSpotlight.tsx must be in the source glob").toBeDefined();
    expect(src).not.toContain("can't be added");
    expect(src).toContain("<PlantTankPanel");
    expect(src).toContain("<InvertTankPanel");
  });

  it("App folds /fish, /plants and /invertebrates into the Aquadex, with a tank's Plants page", () => {
    const src = byPath("./App.tsx")!;
    expect(src, "App.tsx must be in the source glob").toBeDefined();
    const routes = new Map([...src.matchAll(/<Route\s+path="([^"]+)"\s+element=\{([^\n]*)\}\s*\/>/g)].map((m) => [m[1], m[2]]));
    expect(routes.get("/fish")).toContain("/aquadex?kingdom=fish");
    expect(routes.get("/plants")).toContain("/aquadex?kingdom=plant");
    expect(routes.get("/invertebrates")).toContain("/aquadex?kingdom=invertebrate");
    expect(routes.has("/tank/:id/plants")).toBe(true);
  });
});
