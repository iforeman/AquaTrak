import { describe, it, expect } from "vitest";
import {
  redfield,
  co2Grade,
  waterAlerts,
  type WaterAlert,
} from "./waterAlerts";

describe("redfield", () => {
  it("is nitrate * 0.625 / phosphate to 1 decimal", () => {
    expect(redfield(20, 0.5)).toBe(25);
    expect(redfield(5, 1)).toBe(3.1);
  });

  it("is null unless both inputs are positive", () => {
    expect(redfield(5, 0)).toBeNull();
    expect(redfield(0, 1)).toBeNull();
    expect(redfield(null, 1)).toBeNull();
    expect(redfield(1, null)).toBeNull();
  });
});

describe("co2Grade", () => {
  it("grades boundaries of the dosing band", () => {
    expect(co2Grade(11)).toBe("very_low");
    expect(co2Grade(12)).toBe("low");
    expect(co2Grade(20)).toBe("ok");
    expect(co2Grade(30)).toBe("high");
    expect(co2Grade(40)).toBe("toxic");
  });
});

describe("waterAlerts", () => {
  it("gives none for a clean reading", () => {
    const alerts = waterAlerts({
      nitrite: 0,
      nitrate: 10,
      co2: 25,
      ph: 7,
      ammonia: 0,
    });
    expect(alerts).toEqual([]);
  });

  it("flags nitrite over 0.25 (the shared waterRanges limit) as a danger, and 0.25 as nothing", () => {
    const danger: WaterAlert[] = waterAlerts({ nitrite: 0.3 });
    expect(danger).toEqual([
      {
        key: "nitrite",
        level: "danger",
        text: "Nitrite over 0.25 ppm may be dangerous for your fish.",
      },
    ]);
    expect(waterAlerts({ nitrite: 0.25 })).toEqual([]);
  });

  it("does not shadow the pH caution behind an out-of-range pH", () => {
    const alerts = waterAlerts({ ph: 9.5 });
    expect(alerts).toEqual([
      {
        key: "ph_extreme",
        level: "danger",
        text: "pH outside 4.5-9 is very dangerous for your fish.",
      },
    ]);
    expect(alerts.some((a) => a.key === "ph_high")).toBe(false);
  });

  it("computes free ammonia from the reading, pH and temperature", () => {
    const alerts = waterAlerts({ ammonia: 1, ph: 8, temperature: 25 });
    expect(alerts).toEqual([
      {
        key: "nh3",
        level: "caution",
        text: "Free ammonia 0.0538 ppm: Alarm.",
      },
    ]);
  });

  it("emits one alert per matching rule, in the table's order", () => {
    const alerts = waterAlerts({
      nitrite: 0.6,
      nitrate: 50,
      co2: 35,
      ammonia: 2,
      ph: 8,
      iron: 0.3,
      copper: 0.1,
      phosphate: 0.1,
      temperature: 25,
    });
    expect(alerts.map((a) => a.key)).toEqual([
      "nitrite",
      "nitrate",
      "co2_high",
      "nh3",
      "iron",
      "copper",
      "redfield_high",
    ]);
  });
});
