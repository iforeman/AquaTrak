import { describe, it, expect } from "vitest";
import {
  COMPOUNDS,
  ELEMENTS,
  PARAM_ELEMENTS,
  METHOD_PARAMS,
  METHODS,
  M_EI,
  M_ADA,
  type Compound,
} from "./fertiliserData";

describe("fertiliserData compounds", () => {
  it("has 25 compounds with unique formulas", () => {
    expect(COMPOUNDS).toHaveLength(25);
    const formulas = COMPOUNDS.map((c) => c.formula);
    expect(new Set(formulas).size).toBe(COMPOUNDS.length);
  });

  it("targets belong to PARAM_ELEMENTS with k[target] > 0", () => {
    for (const c of COMPOUNDS) {
      expect(PARAM_ELEMENTS).toContain(c.target);
      expect(c.k[c.target]).toBeGreaterThan(0);
    }
  });

  it("keeps every k key in ELEMENTS", () => {
    const elements = ELEMENTS as readonly string[];
    for (const c of COMPOUNDS) {
      for (const key of Object.keys(c.k)) {
        expect(elements).toContain(key);
      }
    }
  });

  it("pins the key k and solubility values", () => {
    const kno3 = COMPOUNDS.find((c: Compound) => c.formula === "KNO3");
    expect(kno3?.k.NO3).toBe(0.6133124166);
    const csm = COMPOUNDS.find((c: Compound) => c.formula === "CSM+B");
    expect(csm?.k.Cu).toBe(0.0009);
    const caC = COMPOUNDS.find((c: Compound) => c.formula === "CaCO3");
    expect(caC?.solubility).toBe(0.007);
  });
});

describe("fertiliserData method params", () => {
  it("has the 7 PARAM_ELEMENTS keys, each with 8 rows of 4 numbers", () => {
    expect(Object.keys(METHOD_PARAMS).sort()).toEqual([...PARAM_ELEMENTS].sort());
    for (const key of PARAM_ELEMENTS) {
      const rows = METHOD_PARAMS[key]!;
      expect(rows).toHaveLength(8);
      for (const row of rows) {
        expect(row).toHaveLength(4);
        for (const cell of row) {
          expect(typeof cell).toBe("number");
          expect(Number.isFinite(cell)).toBe(true);
        }
      }
    }
  });

  it("pins the EI NO3 target and the ADA Fe row", () => {
    expect(METHOD_PARAMS.NO3![M_EI]![0]).toBe(7.5);
    expect(METHOD_PARAMS.Fe![M_ADA]).toEqual([0.1, 0.03, 0.6, 0.5]);
  });

  it("has 8 method names", () => {
    expect(METHODS).toHaveLength(8);
  });
});
