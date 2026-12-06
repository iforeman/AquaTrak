import { describe, it, expect } from "vitest";
import { layout, zoneOf, DRAW_CAP, type LayoutFishInput } from "./tankLayout";

const TANK = { width_cm: 100, height_cm: 60 };

describe("zoneOf", () => {
  it("routes top / middle / bottom / all / unknown to a band", () => {
    expect(zoneOf("top")).toBe("top");
    expect(zoneOf("Top Dweller")).toBe("top");
    expect(zoneOf("bottom")).toBe("bottom");
    expect(zoneOf("bottom-dweller")).toBe("bottom");
    expect(zoneOf("middle")).toBe("mid");
    expect(zoneOf("all")).toBe("mid"); // spans every band, so it sits mid
    expect(zoneOf("")).toBe("mid");
    expect(zoneOf("unknown")).toBe("mid");
    expect(zoneOf(undefined)).toBe("mid");
    expect(zoneOf(null)).toBe("mid");
  });
});

describe("layout zone math", () => {
  it("places each band on its centre line of the height", () => {
    const stock: LayoutFishInput[] = [
      { species: "A", qty: 1, swimZone: "top" },
      { species: "B", qty: 1, swimZone: "mid" },
      { species: "C", qty: 1, swimZone: "bottom" },
    ];
    const { fish } = layout(TANK, stock);
    expect(fish.map((f) => f.y)).toEqual([10, 30, 50]); // 60 * 1/6, 3/6, 5/6
    expect(fish.map((f) => f.x)).toEqual([50, 50, 50]); // one per band, centred
    expect(fish.map((f) => f.zone)).toEqual(["top", "mid", "bottom"]);
  });

  it("spaces fish evenly across the length within a zone", () => {
    const { fish } = layout(TANK, [{ species: "Tetra", qty: 3, swimZone: "mid", maxSizeCm: 4 }]);
    expect(fish).toHaveLength(3);
    expect(fish.every((f) => f.y === 30)).toBe(true);
    expect(fish.map((f) => f.x)).toEqual([100 * 0.5 / 3, 100 * 1.5 / 3, 100 * 2.5 / 3]);
    expect(fish.map((f) => f.len)).toEqual([4, 4, 4]); // len = max_size_cm
  });

  it("is deterministic and gives a length of 0 when max_size_cm is unknown", () => {
    const stock: LayoutFishInput[] = [
      { species: "Known", qty: 2, swimZone: "mid", maxSizeCm: 5 },
      { species: "Unknown", qty: 1 },
    ];
    const a = layout(TANK, stock);
    const b = layout(TANK, stock);
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
    expect(a.fish.find((f) => f.name === "Unknown")?.len).toBe(0);
  });

  it("returns an empty result for empty stock", () => {
    expect(layout(TANK, [])).toEqual({ fish: [], warnings: [], more: 0 });
  });
});

describe("layout warnings", () => {
  it("warns when max_size_cm exceeds a quarter of the tank length", () => {
    const { warnings } = layout(
      { width_cm: 80, height_cm: 40 },
      [{ species: "Discus", qty: 1, swimZone: "mid", maxSizeCm: 30 }],
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("Discus");
    expect(warnings[0]).toContain("20 cm"); // quarter of 80
  });

  it("does not warn when max_size_cm is within a quarter of the length", () => {
    expect(
      layout({ width_cm: 80, height_cm: 40 }, [{ species: "Discus", qty: 1, maxSizeCm: 20 }])
        .warnings,
    ).toEqual([]);
  });

  it("emits one warning per species, not per individual fish", () => {
    const { warnings } = layout(
      { width_cm: 80, height_cm: 40 },
      [
        { species: "Discus", qty: 3, swimZone: "mid", maxSizeCm: 30 },
        { species: "Discus", qty: 2, swimZone: "top", maxSizeCm: 30 },
      ],
    );
    expect(warnings).toHaveLength(1);
  });
});

describe("layout drawing cap", () => {
  it("caps drawn fish at 30 and reports the overflow as '+N more'", () => {
    const stock: LayoutFishInput[] = [
      { species: "Neon", qty: 35, swimZone: "top", maxSizeCm: 3 },
    ];
    const res = layout({ width_cm: 120, height_cm: 60 }, stock);
    expect(res.fish).toHaveLength(30);
    expect(res.fish.every((f) => f.zone === "top")).toBe(true);
    expect(res.more).toBe(5);
    expect(DRAW_CAP).toBe(30);
  });
});

describe("layout review fixes", () => {
  it("a big shoal can't push another species out of the drawing", () => {
    const res = layout({ width_cm: 120, height_cm: 60 }, [
      { species: "Neon", qty: 35, swimZone: "mid", maxSizeCm: 3 },
      { species: "Cory", qty: 2, swimZone: "bottom", maxSizeCm: 6 },
    ]);
    expect(res.fish).toHaveLength(30);
    expect(res.fish.some((f) => f.name === "Cory")).toBe(true);
    expect(res.more).toBe(7);
  });

  it("labels only the first fish of each species run in a zone", () => {
    const { fish } = layout(TANK, [
      { species: "Neon", qty: 3, swimZone: "mid" },
      { species: "Rasbora", qty: 2, swimZone: "mid" },
    ]);
    expect(fish.map((f) => [f.name, f.label])).toEqual([
      ["Neon", true], ["Neon", false], ["Neon", false], ["Rasbora", true], ["Rasbora", false],
    ]);
  });

  it("writes warning lengths in the unit it is given", () => {
    const { warnings } = layout({ width_cm: 80, height_cm: 40 }, [{ species: "Oscar", qty: 1, maxSizeCm: 35 }],
      (cm) => `${Math.round((cm / 2.54) * 10) / 10} in`);
    expect(warnings[0]).toContain("13.8 in");
    expect(warnings[0]).toContain("7.9 in");
  });
});
