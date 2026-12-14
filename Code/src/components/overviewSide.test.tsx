import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StockingCard, TempWeekCard, WaterParamsCard } from "./OverviewSide";
import source from "./OverviewSide.tsx?raw";

describe("WaterParamsCard", () => {
  it("shows one row per present value with the matching badge, else safe", () => {
    const html = renderToStaticMarkup(
      <WaterParamsCard
        reading={{ temperature: 24, ph: 7.2, ammonia: 0, nitrite: null, nitrate: 40, kh: 4, gh: null }}
        assessments={[{ param: "nitrate", level: "caution", text: "High." }]}
      />,
    );
    expect(html.match(/<tr/g)).toHaveLength(6);
    expect(html).toContain("24 °C");
    expect(html).toContain("40 ppm");
    expect(html).toContain("4 °dH");
    expect(html).not.toContain("Nitrite");
    expect(html).not.toContain(">GH<");
    expect(html.match(/data-level="caution"/g)).toHaveLength(1);
    expect(html.match(/data-level="safe"/g)).toHaveLength(4);
  });

  it("says when there is no reading", () => {
    const html = renderToStaticMarkup(<WaterParamsCard reading={undefined} assessments={[]} />);
    expect(html).toContain("No readings yet.");
    expect(html).not.toContain("<table");
  });
});

describe("TempWeekCard", () => {
  const today = new Date().toISOString();

  it("needs two temperatures from this week", () => {
    const html = renderToStaticMarkup(
      <TempWeekCard
        readings={[
          { date_iso: today, temperature: 24 },
          { date_iso: today, temperature: null },
          { date_iso: "2000-01-01T00:00:00Z", temperature: 25 },
        ]}
      />,
    );
    expect(html).toContain("Not enough readings this week.");
  });

  it("draws the chart with two", () => {
    const html = renderToStaticMarkup(
      <TempWeekCard readings={[{ date_iso: today, temperature: 24 }, { date_iso: today, temperature: 25 }]} />,
    );
    expect(html).not.toContain("Not enough readings this week.");
    expect(html).toContain("recharts-responsive-container");
  });
});

describe("StockingCard", () => {
  const render = (ratio: number) =>
    renderToStaticMarkup(
      <StockingCard ratio={ratio} current={27.2} max={29} stock={[{ species: "Neon Tetra", qty: 8 }]} bottleneck="Waste is the limit." />,
    );

  it("shows the bioload line, chips and bottleneck", () => {
    const html = render(0.93);
    expect(html).toContain("27 / 29 · 93 %");
    expect(html).toContain("Neon Tetra ×8");
    expect(html).toContain("Waste is the limit.");
  });

  it("sizes and tones the bar", () => {
    expect(render(0.5)).toMatch(/bg-\[var\(--neu-accent\)\]" style="width:50%"/);
    expect(render(1.3)).toMatch(/bg-\[var\(--neu-warn\)\]" style="width:100%"/);
  });
});

it("OverviewSide.tsx has no hex colours", () => {
  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
});
