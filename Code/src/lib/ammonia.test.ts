import { describe, it, expect } from "vitest";
import { freeAmmonia, nh3Level, NH3_LABEL } from "./ammonia";

describe("freeAmmonia", () => {
  it("computes free NH3 from total, pH and temperature (°C)", () => {
    expect(freeAmmonia(1, 8, 25)).toBe(0.0538);
    expect(freeAmmonia(2, 7, 28)).toBe(0.0139);
  });

  it("returns null when an input is null", () => {
    expect(freeAmmonia(1, null, 25)).toBeNull();
    expect(freeAmmonia(1, 8, null)).toBeNull();
    expect(freeAmmonia(null, 8, 25)).toBeNull();
  });

  it("treats 0 ppm total as a valid reading giving 0, not null", () => {
    expect(freeAmmonia(0, 8, 25)).toBe(0);
  });

  it("returns null for a negative total", () => {
    expect(freeAmmonia(-1, 8, 25)).toBeNull();
  });
});

describe("nh3Level", () => {
  it("maps an NH3 value to its severity band", () => {
    expect(nh3Level(0.01)).toBe("ok");
    expect(nh3Level(0.02)).toBe("alert");
    expect(nh3Level(0.05)).toBe("alarm");
    expect(nh3Level(0.2)).toBe("toxic");
    expect(nh3Level(0.5)).toBe("deadly");
  });

  it("switches band exactly at the thresholds", () => {
    expect(nh3Level(0)).toBe("ok");
    expect(nh3Level(0.0199)).toBe("ok");
    expect(nh3Level(0.0499)).toBe("alert");
    expect(nh3Level(0.1999)).toBe("alarm");
  });
});

describe("NH3_LABEL", () => {
  it("labels every level", () => {
    expect(NH3_LABEL).toEqual({
      ok: "Safe",
      alert: "Alert",
      alarm: "Alarm",
      toxic: "Toxic",
      deadly: "Deadly",
    });
  });
});
