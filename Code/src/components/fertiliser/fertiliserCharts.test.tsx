import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import MethodChart from "./MethodChart";
import CompositionPie from "./CompositionPie";

describe("MethodChart", () => {
  it("renders the five method labels for a param element (NO3)", () => {
    const html = renderToStaticMarkup(<MethodChart element="NO3" current={7} />);
    for (const label of ["Walstad", "Est.Index", "PPS", "PMDD", "ADA"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("NO3: method ranges");
  });

  it("renders nothing for an element with no method ranges (B)", () => {
    const html = renderToStaticMarkup(<MethodChart element="B" current={0} />);
    expect(html).toBe("");
  });
});

describe("CompositionPie", () => {
  it("names every element of the KNO3 composition (K, N and O)", () => {
    const html = renderToStaticMarkup(<CompositionPie formula="KNO3" />);
    expect(html).toContain("KNO3 composition");
    expect(html).toContain("K");
    expect(html).toContain("N");
    expect(html).toContain("O");
  });
});
