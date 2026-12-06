import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Calculators, { CalculatorSeed } from "./Calculators";

const client = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const render = (seed?: CalculatorSeed): string =>
  renderToStaticMarkup(
    <QueryClientProvider client={client()}>
      <Calculators {...seed} />
    </QueryClientProvider>,
  );

describe("Calculators heater", () => {
  it("a 60 × 30 × 35 cm glass tank on a wooden stand, 5 °C rise", () => {
    const html = render({
      heaterWidth: "60",
      heaterDepth: "30",
      heaterWater: "35",
      heaterWall: "0.6",
      heaterDelta: "5",
      heaterWallMat: "glass",
      heaterStand: "wood",
    });
    expect(html).toContain("To keep temperature: 41 W");
    expect(html).toContain("To reach it: 64.3 W");
    expect(html).toContain("41");
    expect(html).toContain("64.3");
  });
});

describe("Calculators pH · KH · CO2", () => {
  it("pH 7 and KH 4 show CO2 12", () => {
    const html = render({ ph: "7", kh: "4" });
    expect(html).toContain('id="calc-co2"');
    expect(html).toContain("12");
  });
});

describe("Calculators converters", () => {
  it("converting 1 kg to lb shows 2.2", () => {
    const html = render({
      convKind: "mass",
      convValue: "1",
      convFrom: "kg",
      convTo: "lb",
    });
    expect(html).toContain("2.2");
  });
});
