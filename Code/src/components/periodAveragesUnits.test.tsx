import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const units = vi.hoisted(() => ({ value: { volume: "L", length: "cm", temp: "F", hardness: "ppm" } }));
vi.mock("../hooks/useUnits", () => ({ useUnits: () => units.value }));
vi.mock("../hooks/useReadingSeries", () => ({
  useReadingSeries: () => ({
    data: [{ date_iso: new Date().toISOString().slice(0, 10), temperature: 25, ph: 7.2 }],
  }),
}));
const { PeriodAverages } = await import("./WaterTrends");

describe("PeriodAverages units", () => {
  it("shows 25 °C as 77 under imperial units and leaves pH alone", () => {
    const html = renderToStaticMarkup(<PeriodAverages tankId="t" range="all" />);
    expect(html).toContain(">77<");
    expect(html).toContain(">7.2<");
  });

  it("shows 25 under metric units", () => {
    units.value = { volume: "L", length: "cm", temp: "C", hardness: "dH" };
    const html = renderToStaticMarkup(<PeriodAverages tankId="t" range="all" />);
    expect(html).toContain(">25<");
    expect(html).not.toContain(">77<");
  });
});
