import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  gaugesFor,
  valueText,
  WaterGauges,
  ParameterRanges,
  type Gauge,
} from "./WaterGauges";
import type { Specimen } from "../../lib/aquadex/specimen";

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

const keysOf = (gs: Gauge[]) => gs.map((g) => g.key);

describe("gaugesFor", () => {
  it("gives pH, temperature and hardness to a freshwater specimen", () => {
    const gs = gaugesFor(spec({ waterTypes: ["freshwater"], ph: { min: 6.8, max: 7.4 } }), "C");
    expect(keysOf(gs)).toEqual(["ph", "temp", "gh", "kh"]);
    expect(gs[0]!.scale).toEqual([4, 9]); // not sea-only: the wide pH band
    expect(gs[0]!.digits).toBe(1);
    expect(gs[0]!.unit).toBe("");
    expect(gs[1]!.scale).toEqual([15, 32]);
    expect(gs[1]!.unit).toBe("°C");
    expect(gs[2]).toMatchObject({ key: "gh", label: "General hardness", scale: [0, 30], unit: "dGH" });
    expect(gs[3]).toMatchObject({ key: "kh", label: "Carbonate hardness", scale: [0, 20], unit: "dKH" });
  });

  it("gives a sea-only specimen specific gravity, then hardness on the sea-water GH scale", () => {
    const gs = gaugesFor(spec({ waterTypes: ["marine"], sg: { min: 1.021, max: 1.025 } }), "C");
    expect(keysOf(gs)).toEqual(["ph", "temp", "sg", "gh", "kh"]);
    expect(gs[3]).toMatchObject({ key: "gh", scale: [0, 400], unit: "dGH" });
    expect(gs[4]).toMatchObject({ key: "kh", scale: [0, 20] });
    expect(gs[0]!.scale).toEqual([7, 9]); // sea-only: the tight pH band
    expect(gs[2]).toMatchObject({
      key: "sg",
      label: "Specific gravity",
      scale: [1.015, 1.03],
      digits: 3,
      unit: "",
      range: { min: 1.021, max: 1.025 },
    });
  });

  it("adds specific gravity to a brackish tank's hardness rows", () => {
    const gs = gaugesFor(spec({ waterTypes: ["brackish"], sg: { min: 1.001, max: 1.02 } }), "C");
    expect(keysOf(gs)).toEqual(["ph", "temp", "gh", "kh", "sg"]);
    expect(gs[0]!.scale).toEqual([4, 9]); // brackish is not sea-only
    expect(gs[4]).toMatchObject({ key: "sg", scale: [1.0, 1.025], digits: 3, unit: "" });
  });

  it("treats a sea-plus-brackish specimen as not sea-only", () => {
    const gs = gaugesFor(spec({ waterTypes: ["marine", "brackish"] }), "C");
    expect(keysOf(gs)).toEqual(["ph", "temp", "gh", "kh", "sg"]);
    expect(gs[0]!.scale).toEqual([4, 9]);
    expect(gs[4]!.scale).toEqual([1.0, 1.025]); // the brackish gravity band
  });
});

describe("gaugesFor temperature units", () => {
  const s = spec({ tempC: { min: 25, max: 30 } });

  it("reads celsius straight from the stored range", () => {
    const temp = gaugesFor(s, "C").find((g) => g.key === "temp");
    expect(temp).toMatchObject({ scale: [15, 32], unit: "°C", digits: 0, range: { min: 25, max: 30 } });
  });

  it("converts to fahrenheit and switches scale and unit", () => {
    const temp = gaugesFor(s, "F").find((g) => g.key === "temp");
    expect(temp).toMatchObject({
      scale: [59, 90],
      unit: "°F",
      digits: 0,
      range: { min: 77, max: 86 }, // 25C -> 77F, 30C -> 86F
    });
  });
});

describe("valueText", () => {
  it("reads 'not specified' for a null range", () => {
    const ph = gaugesFor(spec({ ph: null }), "C")[0]!;
    expect(ph.range).toBeNull();
    expect(valueText(ph)).toBe("not specified");
  });

  it("renders a min–max range with its unit", () => {
    const gs = gaugesFor(spec({ gh: { min: 4, max: 12 } }), "C");
    const gh = gs.find((g) => g.key === "gh");
    expect(gh).toBeDefined();
    expect(valueText(gh!)).toBe("4–12 dGH");
  });

  it("collapses an equal range to a single number", () => {
    const gauge: Gauge = { key: "temp", label: "Temperature", scale: [15, 32], range: { min: 24, max: 24 }, unit: "°C", digits: 0 };
    expect(valueText(gauge)).toBe("24 °C");
  });
});

describe("the rendered components", () => {
  it("draws a role='list' of meters for WaterGauges", () => {
    const html = renderToStaticMarkup(
      <WaterGauges specimen={spec({ ph: { min: 6.8, max: 7.4 }, tempC: { min: 24, max: 28 } })} />,
    );
    expect(html).toContain('role="list"');
    expect(html).toContain('aria-label="Water parameter ranges"');
    expect(html).toContain('role="meter"');
    expect(html).toContain("neu-pressed");
  });

  it("marks each card-back row with 25/50/75% ticks", () => {
    const p = spec({ ph: { min: 6.8, max: 7.4 } });
    const html = renderToStaticMarkup(<ParameterRanges specimen={p} />);
    expect(html).toContain('role="list"');
    const ticks = html.match(/aria-hidden="true"/g)?.length ?? 0;
    expect(ticks).toBe(gaugesFor(p, "C").length * 3);
  });
});
