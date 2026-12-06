import { describe, it, expect } from "vitest";
import {
  vendorFiltrationMultiplier,
  type VendorFiltrationConfig,
  type FiltersCount,
  type FilterType,
  type MediaLevel,
  type Maturity,
} from "./filtration";
import { loadVendor } from "./vendor/vendorEngine";

const VOLUMES = [20, 60, 125, 240, 400, 800];
const FLOWS = [100, 300, 750]; // Lph, for advanced-mode points
const FILTER_COUNTS: FiltersCount[] = ["one", "two", "threePlus"];
const FILTER_TYPES: FilterType[] = ["sponge", "internal", "hob", "canister", "sump", "unknown"];
const MEDIA_LEVELS: MediaLevel[] = ["stock", "someExtra", "highBio"];
const MATURITIES: Maturity[] = ["newOrUnsure", "mature"];
const OVERRIDE_MULTS = [0.5, 2.5, 5.0]; // one clamps up, one in-range, one clamps down

const vendor = loadVendor(["filtration-engine"]);
const ENGINE = (vendor as any)?.FILTRATION_ENGINE;
const ENGINE_OK = !!(ENGINE && typeof ENGINE.computeFiltrationMultiplier === "function");

const simpleCfg = (
  filtersCount: FiltersCount,
  mainFilterType: FilterType,
  mediaLevel: MediaLevel,
  maturity: Maturity,
): VendorFiltrationConfig => ({
  isSimpleMode: true,
  overrideEnabled: false,
  overrideMultiplier: null,
  simpleInput: { filtersCount, mainFilterType, mediaLevel, maturity },
  advancedInput: null,
});

const vendorCall = (vol: number, cfg: VendorFiltrationConfig | null): number =>
  (ENGINE as any).computeFiltrationMultiplier(vol, 0, cfg);

describe.skipIf(!ENGINE_OK)("filtration-engine parity vs vendor FILTRATION_ENGINE", () => {
  it("matches the vendor for every simple-mode combination", () => {
    let checked = 0;
    for (const vol of VOLUMES) {
      for (const filtersCount of FILTER_COUNTS) {
        for (const mainFilterType of FILTER_TYPES) {
          for (const mediaLevel of MEDIA_LEVELS) {
            for (const maturity of MATURITIES) {
              const cfg = simpleCfg(filtersCount, mainFilterType, mediaLevel, maturity);
              expect(vendorFiltrationMultiplier(vol, 0, cfg)).toBe(vendorCall(vol, cfg));
              checked += 1;
            }
          }
        }
      }
    }
    expect(checked).toBe(
      VOLUMES.length * FILTER_COUNTS.length * FILTER_TYPES.length * MEDIA_LEVELS.length * MATURITIES.length,
    );
  });
});

describe.skipIf(!ENGINE_OK)("filtration-engine advanced-mode parity", () => {
  it("matches the vendor across 3 flow values per volume", () => {
    for (const vol of VOLUMES) {
      for (const flow of FLOWS) {
        const cfg: VendorFiltrationConfig = {
          isSimpleMode: false,
          overrideEnabled: false,
          overrideMultiplier: null,
          advancedInput: {
            filters: [{ ratedFlowLph: flow, filterType: "canister" }],
            mediaLevel: "someExtra",
            maturity: "mature",
          },
        };
        expect(vendorFiltrationMultiplier(vol, 0, cfg)).toBe(vendorCall(vol, cfg));
      }
    }
  });

  it("dense sweep: every type x media x maturity x volume, flow 0-2000 L/h in 10s", () => {
    for (const vol of VOLUMES)
      for (const filterType of FILTER_TYPES)
        for (const mediaLevel of MEDIA_LEVELS)
          for (const maturity of MATURITIES)
            for (let flow = 0; flow <= 2000; flow += 10) {
              const cfg: VendorFiltrationConfig = {
                isSimpleMode: false, overrideEnabled: false, overrideMultiplier: null,
                advancedInput: { filters: [{ ratedFlowLph: flow, filterType }], mediaLevel, maturity },
              };
              expect(vendorFiltrationMultiplier(vol, 0, cfg)).toBe(vendorCall(vol, cfg));
            }
  });

  it("matches the vendor for a summed multi-filter advanced config", () => {
    const cfg: VendorFiltrationConfig = {
      isSimpleMode: false,
      overrideEnabled: false,
      overrideMultiplier: null,
      advancedInput: {
        filters: [
          { ratedFlowLph: 1200, filterType: "canister" },
          { ratedFlowLph: 300, filterType: "internal" },
        ],
        mediaLevel: "highBio",
        maturity: "mature",
      },
    };
    expect(vendorFiltrationMultiplier(240, 0, cfg)).toBe(vendorCall(240, cfg));
  });
});

describe.skipIf(!ENGINE_OK)("filtration-engine override + defaults parity", () => {
  it("applies an override multiplier identically to the vendor", () => {
    for (const m of OVERRIDE_MULTS) {
      const cfg: VendorFiltrationConfig = {
        isSimpleMode: true,
        overrideEnabled: true,
        overrideMultiplier: m,
        simpleInput: { filtersCount: "threePlus", mainFilterType: "sump", mediaLevel: "highBio", maturity: "mature" },
        advancedInput: null,
      };
      expect(vendorFiltrationMultiplier(240, 0, cfg)).toBe(vendorCall(240, cfg));
    }
  });

  it("returns 1.00 for a null config (default)", () => {
    for (const vol of VOLUMES) {
      expect(vendorFiltrationMultiplier(vol, 0, null)).toBe(1);
      expect(vendorCall(vol, null)).toBe(1);
    }
  });
});
