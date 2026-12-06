import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AquaCalcPro, TANK_SHAPE_OPTIONS, calculateAll } from "./aquacalc-pro";

describe("AquaCalc Pro (vendored)", () => {
  it("renders shape names and info tooltips", () => {
    const html = renderToStaticMarkup(<AquaCalcPro lenUnit="cm" volUnit="L" />);
    expect(html).toContain("Rectangle");
    const infoTips = html.match(/aria-label="About /g);
    expect(infoTips).not.toBeNull();
    expect(infoTips!.length).toBeGreaterThanOrEqual(6);
  });

  it("has 12 tank shapes", () => {
    expect(TANK_SHAPE_OPTIONS).toHaveLength(12);
  });

  it("exposes the calculator", () => {
    expect(typeof calculateAll).toBe("function");
  });
});
