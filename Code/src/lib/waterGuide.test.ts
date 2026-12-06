import { describe, it, expect } from "vitest";
import {
  assessReading,
  type StockSpeciesLike,
  type ReadingForAssessment,
} from "./waterGuide";

const species = (o?: Partial<StockSpeciesLike>): StockSpeciesLike => ({
  name: "Fish",
  phMin: 6.0,
  phMax: 7.5,
  tempMinC: 24,
  tempMaxC: 28,
  ...o,
});

describe("assessReading — ammonia & nitrite (0 safe, <=0.25 caution, else danger)", () => {
  it("ammonia 0 is safe", () => {
    expect(assessReading({ ammonia: 0 })[0]).toEqual(
      expect.objectContaining({ param: "Ammonia", level: "safe" }),
    );
  });

  it("grades free NH3 when pH and temperature are present, total ammonia otherwise", () => {
    const low = assessReading({ ammonia: 0.3, ph: 6.5, temperature: 25 }).find(a => a.param === "Ammonia")!;
    expect(low.level).toBe("safe");
    const high = assessReading({ ammonia: 2, ph: 8.5, temperature: 28 }).find(a => a.param === "Ammonia")!;
    expect(high.level).toBe("danger");
    const fb = assessReading({ ammonia: 0.3, ph: 6.5 }).find(a => a.param === "Ammonia")!;
    expect(fb.level).toBe("danger");
    expect(fb.text).toMatch(/Total ammonia only/);
  });

  it("ammonia trace 0..0.25 is caution, above 0.25 is danger", () => {
    expect(assessReading({ ammonia: 0.1 }).find(a => a.param === "Ammonia")!.level).toBe("caution");
    expect(assessReading({ ammonia: 0.25 }).find(a => a.param === "Ammonia")!.level).toBe("caution");
    expect(assessReading({ ammonia: 0.26 }).find(a => a.param === "Ammonia")!.level).toBe("danger");
  });

  it("nitrite follows the same 0 / 0.25 rule", () => {
    expect(assessReading({ nitrite: 0 }).find(a => a.param === "Nitrite")!.level).toBe("safe");
    expect(assessReading({ nitrite: 0.25 }).find(a => a.param === "Nitrite")!.level).toBe("caution");
    expect(assessReading({ nitrite: 0.3 }).find(a => a.param === "Nitrite")!.level).toBe("danger");
  });
});

describe("assessReading — nitrate (<20 safe, <=40 caution, else danger)", () => {
  it("is safe under 20", () => {
    expect(assessReading({ nitrate: 10 }).find(a => a.param === "Nitrate")!.level).toBe("safe");
    expect(assessReading({ nitrate: 19.9 }).find(a => a.param === "Nitrate")!.level).toBe("safe");
  });

  it("is caution up to 40", () => {
    expect(assessReading({ nitrate: 20 }).find(a => a.param === "Nitrate")!.level).toBe("caution");
    expect(assessReading({ nitrate: 40 }).find(a => a.param === "Nitrate")!.level).toBe("caution");
  });

  it("is danger above 40", () => {
    expect(assessReading({ nitrate: 41 }).find(a => a.param === "Nitrate")!.level).toBe("danger");
  });
});

describe("assessReading — pH & temperature use the intersection of stocked ranges", () => {
  const stock = [
    species({ name: "Neon Tetra", phMin: 6.0, phMax: 7.5, tempMinC: 24, tempMaxC: 28 }),
    species({ name: "Guppy", phMin: 6.5, phMax: 7.0, tempMinC: 22, tempMaxC: 30 }),
  ];

  it("pH inside the shared window is safe", () => {
    expect(assessReading({ ph: 7.0 }, stock).find(a => a.param === "pH")!.level).toBe("safe");
    expect(assessReading({ ph: 6.6 }, stock).find(a => a.param === "pH")!.level).toBe("safe");
  });

  it("pH just outside (>0 window, <=0.5) is caution, >0.5 is danger", () => {
    expect(assessReading({ ph: 6.4 }, stock).find(a => a.param === "pH")!.level).toBe("caution");
    expect(assessReading({ ph: 5.9 }, stock).find(a => a.param === "pH")!.level).toBe("danger");
    expect(assessReading({ ph: 7.1 }, stock).find(a => a.param === "pH")!.level).toBe("caution");
    expect(assessReading({ ph: 7.6 }, stock).find(a => a.param === "pH")!.level).toBe("danger");
  });

  it("temperature inside the shared window is safe", () => {
    expect(assessReading({ temperature: 26 }, stock).find(a => a.param === "Temperature")!.level).toBe("safe");
  });

  it("temperature just outside (<=2 C) is caution, >2 C is danger", () => {
    expect(assessReading({ temperature: 23 }, stock).find(a => a.param === "Temperature")!.level).toBe("caution");
    expect(assessReading({ temperature: 22 }, stock).find(a => a.param === "Temperature")!.level).toBe("caution");
    expect(assessReading({ temperature: 21.5 }, stock).find(a => a.param === "Temperature")!.level).toBe("danger");
    expect(assessReading({ temperature: 30.5 }, stock).find(a => a.param === "Temperature")!.level).toBe("danger");
  });
});

describe("assessReading — no stock skips the range checks", () => {
  it("omits pH and temperature when the tank is empty", () => {
    const out = assessReading({ ammonia: 0, nitrate: 10, ph: 7.0, temperature: 26 }, []);
    const params = out.map(a => a.param).sort();
    expect(params).toEqual(["Ammonia", "Nitrate"]);
    expect(out.find(a => a.param === "pH")).toBeUndefined();
    expect(out.find(a => a.param === "Temperature")).toBeUndefined();
  });

  it("still assesses the absolute thresholds with no stock", () => {
    const out = assessReading({ ammonia: 0.5, nitrite: 0, nitrate: 50 }, []);
    expect(out.find(a => a.param === "Ammonia")!.level).toBe("danger");
    expect(out.find(a => a.param === "Nitrite")!.level).toBe("safe");
    expect(out.find(a => a.param === "Nitrate")!.level).toBe("danger");
  });
});

describe("assessReading — unmeasured fields are skipped", () => {
  it("leaves out parameters that are not in the reading", () => {
    const out = assessReading({ ammonia: 0 }, [species()]);
    const params = out.map(a => a.param).sort();
    expect(params).toEqual(["Ammonia"]);
  });

  it("treats a null reading field as not measured", () => {
    const out = assessReading({ ammonia: 0, nitrate: null as number | null }, []);
    expect(out.find(a => a.param === "Nitrate")).toBeUndefined();
  });

  it("leaves out ammonia when it is a null ('not measured') reading", () => {
    const out = assessReading({ ammonia: null, nitrate: 10 }, []);
    expect(out.find(a => a.param === "Ammonia")).toBeUndefined();
    expect(out.map(a => a.param)).toEqual(["Nitrate"]);
  });
});

describe("assessReading — output shape", () => {
  it("returns { param, level, text } with one assessment per parameter", () => {
    const reading: ReadingForAssessment = { ammonia: 0, nitrite: 0, nitrate: 10 };
    const out = assessReading(reading, []);
    expect(out).toHaveLength(3);
    for (const a of out) {
      expect(typeof a.param).toBe("string");
      expect(["safe", "caution", "danger"]).toContain(a.level);
      expect(typeof a.text).toBe("string");
      expect(a.text.length).toBeGreaterThan(0);
    }
    expect(out.map(a => a.param)).toEqual(["Ammonia", "Nitrite", "Nitrate"]);
  });

  it("includes a non-empty, level-appropriate text", () => {
    const out = assessReading({ ammonia: 0.5 }, []);
    expect(out[0]!.text).toContain("toxic");
  });
});

describe("assessReading — review fixes", () => {
  const tetra = { name: "Neon Tetra", phMin: 6.0, phMax: 7.0, tempMinC: 22, tempMaxC: 26 };
  const mbuna = { name: "Mbuna", phMin: 7.6, phMax: 8.6, tempMinC: 24, tempMaxC: 28 };

  it("treats pH 0 / temperature 0 (stored for a blank field) as not measured", () => {
    const r = assessReading({ ammonia: 0, nitrite: 0, nitrate: 5, ph: 0, temperature: 0 }, [tetra]);
    expect(r.map((a) => a.param)).toEqual(["Ammonia", "Nitrite", "Nitrate"]);
  });

  it("reports conflicting ranges instead of nudging when the stock has no shared pH window", () => {
    const ph = assessReading({ ph: 7.2 }, [tetra, mbuna]).find((a) => a.param === "pH")!;
    expect(ph.level).toBe("caution");
    expect(ph.text).toMatch(/different pH ranges/);
  });
});
