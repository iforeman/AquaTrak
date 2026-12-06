import { describe, it, expect } from "vitest";
import { filtrationFromEquipment, FILTER_TYPE_OPTIONS, LIVE_MULTIPLIER_HELP, MATURE_DAYS, type FilterItem } from "./filterEquipment";
import { resolveFiltrationMultiplier, FLOW_DERATE, TANK_CAPS, TURNOVER_BANDS } from "./filtration";
import { typeOf } from "./equipmentTypes";

const TODAY = new Date("2026-11-10T12:00:00");
const filter = (specs: object, o: Partial<FilterItem> = {}): FilterItem => ({
  category: "filter",
  specs_json: JSON.stringify(specs),
  purchase_date_iso: "2026-01-01",
  age_months: null,
  ...o,
});

describe("filtrationFromEquipment", () => {
  it("is null when the tank has no filter (other equipment does not count)", () => {
    expect(filtrationFromEquipment([], TODAY)).toBeNull();
    expect(filtrationFromEquipment([{ ...filter({}), category: "heater" }], TODAY)).toBeNull();
  });

  it("one canister with a rated flow: advanced mode, its own type and flow", () => {
    const cfg = filtrationFromEquipment([filter({ filter_type: "Canister", flow_lph: 1000 })], TODAY)!;
    expect(cfg.simpleMode).toBe(false);
    expect(cfg.filterType).toBe("canister");
    expect(cfg.ratedFlowLph).toBeCloseTo(1000);
    expect(cfg.maturity).toBe("mature");
    expect(cfg.override.enabled).toBe(false);
    expect(resolveFiltrationMultiplier(100, cfg)).toBeCloseTo(1.15);
  });

  it("two filters add their derated flows", () => {
    const cfg = filtrationFromEquipment(
      [filter({ filter_type: "Canister", flow_lph: 1000 }), filter({ filter_type: "Sponge", flow_lph: 200 })],
      TODAY,
    )!;
    expect(cfg.filterType).toBe("canister");
    expect(cfg.ratedFlowLph * FLOW_DERATE.canister).toBeCloseTo(1000 * 0.65 + 200 * 0.5);
  });

  it("no flow anywhere: simple mode from the best type", () => {
    const cfg = filtrationFromEquipment([filter({ filter_type: "Sponge" }), filter({ filter_type: "Sump" })], TODAY)!;
    expect(cfg.simpleMode).toBe(true);
    expect(cfg.filterType).toBe("sump");
    expect(resolveFiltrationMultiplier(300, cfg)).toBeCloseTo(1.15);
  });

  it("an unknown or missing type is 'unknown'", () => {
    expect(filtrationFromEquipment([filter({ flow_lph: 500 })], TODAY)!.filterType).toBe("unknown");
  });

  it("bio media: some extra media", () => {
    expect(filtrationFromEquipment([filter({ media_types: ["Bio", "Mechanical"] })], TODAY)!.mediaLevel).toBe("someExtra");
    expect(filtrationFromEquipment([filter({ media_types: ["Mechanical"] })], TODAY)!.mediaLevel).toBe("stock");
  });

  it(`maturity: mature from ${MATURE_DAYS} days, by install date or age in months; no date is new`, () => {
    const at = (iso: string | null, months: number | null = null) =>
      filtrationFromEquipment([filter({}, { purchase_date_iso: iso, age_months: months })], TODAY)!.maturity;
    expect(at("2026-09-29")).toBe("mature"); // 42 days
    expect(at("2026-09-30")).toBe("newOrUnsure"); // 41 days
    expect(at(null, 2)).toBe("mature");
    expect(at(null, 1)).toBe("newOrUnsure");
    expect(at(null)).toBe("newOrUnsure");
  });

  it("the Filter item has a Filter type select with these options", () => {
    const field = typeOf("filter").fields.find((f) => f.key === "filter_type");
    expect(field?.kind).toBe("select");
    expect(field?.options).toEqual([...FILTER_TYPE_OPTIONS]);
  });
});

describe("Live multiplier tooltip text", () => {
  it("says what it is, how it is worked out and what it changes, with the real numbers", () => {
    const t = LIVE_MULTIPLIER_HELP;
    expect(t).toContain("×1.00");
    expect(t.toLowerCase()).toContain("stock");
    expect(t).toContain("Filter items");
    expect(t).toContain("turnover");
    expect(t).toContain("6 weeks");
    for (const c of TANK_CAPS) expect(t).toContain(`×${c.multiplier.toFixed(2)}`);
    for (const b of TURNOVER_BANDS.slice(1)) expect(t).toContain(`×${b.multiplier.toFixed(2)}`);
    for (const [k, v] of Object.entries(FLOW_DERATE)) if (k !== "hob") expect(t).toContain(`${Math.round(v * 100)}%`);
    expect(t).not.toContain("×3.00"); // the manual override is gone with the Filtration panel
  });
});
