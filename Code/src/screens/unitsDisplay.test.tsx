import { describe, it, expect } from "vitest";
import { statsFor } from "../components/aquadex/FlipCard";
import { tankSizeLabel } from "./MyTanks";
import type { Specimen } from "../lib/aquadex/specimen";

function spec(p: Partial<Specimen> = {}): Specimen {
  return {
    slug: "x",
    category: "fish",
    origin: "catalogue",
    name: "X",
    binomial: "x y",
    family: null,
    order: null,
    waterTypes: ["freshwater"],
    maxSizeCm: null,
    groupMin: null,
    minTankL: null,
    diet: null,
    temperamentLabel: null,
    easeLabel: null,
    careStars: null,
    temperamentStars: null,
    placement: null,
    co2: null,
    lighting: null,
    growthRate: null,
    personality: [],
    careTips: [],
    ph: null,
    tempC: null,
    gh: null,
    kh: null,
    sg: null,
    habitat: null,
    appearance: null,
    otherNames: [],
    texts: [],
    ...p,
  };
}

const label = (stats: [string, string][], key: string): string | undefined =>
  stats.find(([k]) => k === key)?.[1];

describe("unit-aware displays", () => {
  it("the card stats read size and temperature in the chosen units", () => {
    const s = spec({ maxSizeCm: 5, tempC: { min: 24, max: 26 } });
    const imp = statsFor(s, { length: "in", temp: "F", volume: "usgal" });
    expect(label(imp, "Size")).toBe("2 in");
    expect(label(imp, "Temp")).toBe("75.2 °F–78.8 °F");
    const met = statsFor(s, { length: "cm", temp: "C", volume: "L" });
    expect(label(met, "Size")).toBe("5 cm");
    expect(label(met, "Temp")).toBe("24 °C–26 °C");
  });
  it("a tank card shows the volume it holds, and 'No size set' when none is stored", () => {
    expect(tankSizeLabel({ vol_total_litres: 60 }, "L")).toBe("60 L");
    expect(tankSizeLabel({ vol_total_litres: null }, "L")).toBe("No size set");
  });
});
