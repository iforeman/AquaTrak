import { describe, it, expect } from "vitest";
import {
  compound,
  ratio,
  methodTarget,
  amountToDissolve,
  elementsAdded,
  isSoluble,
  formatMg,
  hints,
  rangeOf,
  planTotals,
  planError,
  type Setup,
  type PlanInput,
} from "./fertiliser";
import { M_EI, M_PPS, M_RESULT } from "./fertiliserData";

const powder = (formula: string, litres = 100, solutionMl = 0, doseMl = 0): Setup => ({
  formula,
  litres,
  form: "powder",
  solutionMl,
  doseMl,
});

describe("fertiliser: compound + ratio", () => {
  it("resolves a known compound and throws on an unknown one", () => {
    expect(compound("KNO3").target).toBe("NO3");
    expect(() => compound("NoSuchSalt")).toThrow();
  });

  it("ratio is 1 for powder and solutionMl / doseMl for a solution", () => {
    expect(ratio(powder("KNO3"))).toBe(1);
    expect(
      ratio({ formula: "KNO3", litres: 100, form: "solution", solutionMl: 500, doseMl: 5 }),
    ).toBe(100);
  });
});

describe("fertiliser: ratio guard", () => {
  it("a solution setup with a zero dose volume gives NaN, not Infinity", () => {
    const s: Setup = { formula: "KNO3", litres: 100, form: "solution", solutionMl: 500, doseMl: 0 };
    expect(Number.isNaN(ratio(s))).toBe(true);
    expect(ratio({ ...s, doseMl: 5 })).toBe(100);
  });
});

describe("fertiliser: amount + elements added", () => {
  it("KNO3 100 L powder at EI dissolves to 1222.87 mg, adding 4.73 ppm K", () => {
    const s = powder("KNO3", 100);
    const mg = amountToDissolve(s, methodTarget("KNO3", M_EI)!);
    expect(mg).toBeCloseTo(1222.87, 2);
    expect(elementsAdded(s, mg).K).toBeCloseTo(4.73, 2);
  });

  it("KH2PO4 200 L, 500 ml solution of 5 ml dose, target 0.1 dissolves to 2865.67 mg and is soluble", () => {
    const s: Setup = {
      formula: "KH2PO4",
      litres: 200,
      form: "solution",
      solutionMl: 500,
      doseMl: 5,
    };
    const mg = amountToDissolve(s, 0.1);
    expect(mg).toBeCloseTo(2865.67, 2);
    expect(isSoluble(s, mg)).toBe(true);
  });

  it("CaCO3 1000 mg in a 500 ml solution is not soluble", () => {
    const s: Setup = { formula: "CaCO3", litres: 100, form: "solution", solutionMl: 500, doseMl: 5 };
    expect(isSoluble(s, 1000)).toBe(false);
  });

  it("CSM+B 10000 mg powder in 100 L adds 0.09 ppm Cu with a 125% copper hint", () => {
    const s = powder("CSM+B", 100);
    const added = elementsAdded(s, 10000);
    expect(added.Cu).toBeCloseTo(0.09, 2);
    expect(hints("CSM+B", added)).toEqual([
      "Warning: toxic copper concentration. Overdosed 125%",
    ]);
  });
});

describe("fertiliser: targets, formatting, ranges", () => {
  it("methodTarget is null for result-of-my-dose", () => {
    expect(methodTarget("KNO3", M_RESULT)).toBeNull();
  });

  it("formatMg switches to grams above 1000 mg", () => {
    expect(formatMg(1222.87)).toBe("1.22 g");
    expect(formatMg(125)).toBe("125.00 mg");
  });

  it("rangeOf: EI NO3 of 2.3 is low", () => {
    expect(rangeOf("NO3", 2.3, M_EI)).toBe("low");
  });

  it("rangeOf is ok for an element with no method band and high above the band", () => {
    expect(rangeOf("Cu", 0.05, M_EI)).toBe("ok");
    expect(rangeOf("NO3", 60, M_EI)).toBe("high");
  });
});

const plan = (method: number): PlanInput => ({
  setup: powder("KNO3", 100),
  targetPpm: 7.5,
  method,
  doseEveryDays: 2,
  delayDays: 0,
  waterChangeDays: 7,
});

describe("fertiliser: plan totals", () => {
  it("two KNO3 EI plans, 100 L powder, every 2, delay 0, wc 7 add 52.5 ppm NO3", () => {
    const totals = planTotals([plan(M_EI), plan(M_EI)]);
    expect(totals.NO3).toBeCloseTo(52.5, 2);
  });

  it("the same two plans on PPS add 15 ppm NO3 (PPS is not multiplied)", () => {
    const totals = planTotals([plan(M_PPS), plan(M_PPS)]);
    expect(totals.NO3).toBeCloseTo(15, 2);
  });
});

describe("fertiliser: plan error", () => {
  it("a zero dose interval is caught first", () => {
    expect(planError(0, 0, 7)).toBe("Dose interval can't be zero.");
  });

  it("a water-change interval not greater than the dose interval is caught", () => {
    expect(planError(10, 0, 7)).toBe("Water change interval should be greater than dose interval.");
  });

  it("a delay past the last dose is caught", () => {
    expect(planError(2, 8, 9)).toBe("Delay is too big for these intervals.");
  });

  it("a valid set of intervals has no error", () => {
    expect(planError(2, 0, 7)).toBeNull();
  });
});
