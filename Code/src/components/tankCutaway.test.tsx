import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("../hooks/useUnits", () => ({
  useUnits: () => ({ volume: "L", length: "cm", temp: "C", hardness: "dH" }),
}));

import { TankCutaway } from "./TankCutaway";

const now = new Date(2026, 5, 1);

const base = {
  last_serviced_iso: "2026-05-25",
  purchase_date_iso: null,
  created_at: "2026-01-01",
};

const equipment = [
  { ...base, id: "a", category: "light", name: "Sky LED", last_serviced_iso: "2026-05-30" },
  { ...base, id: "b", category: "heater", name: "Glass Heater", last_serviced_iso: "2020-01-01" },
  { ...base, id: "c", category: "filter", name: "Canister One" },
  { ...base, id: "d", category: "uv", name: "UV Sterilizer" },
  { ...base, id: "e", category: "controller", name: "Brain Box" },
];

const tank = { width_cm: 121, height_cm: 55 };

describe("TankCutaway", () => {
  it("lists every equipment item numbered in order", () => {
    const html = renderToStaticMarkup(
      <TankCutaway tank={tank} stock={[]} equipment={equipment} now={now} />,
    );
    expect(html.match(/data-equipment-callout/g)).toHaveLength(5);
    const names = ["Sky LED", "Glass Heater", "Canister One", "UV Sterilizer", "Brain Box"];
    let at = 0;
    names.forEach((n, i) => {
      const found = html.indexOf(`>${i + 1}</span><span class="flex flex-col min-w-0 grow"><span class="neu-heading text-sm truncate">${n}`, at);
      expect(found).toBeGreaterThan(-1);
      at = found;
    });
    expect(html).toContain("Overdue");
  });

  it("shows the formatted width and height in the svg", () => {
    const html = renderToStaticMarkup(
      <TankCutaway tank={tank} stock={[]} equipment={[]} now={now} />,
    );
    const svg = html.slice(html.indexOf("<svg"), html.indexOf("</svg>"));
    expect(svg).toContain('aria-label="Tank cutaway"');
    expect(svg).toContain("121 cm");
    expect(svg).toContain("55 cm");
  });

  it("uses no gradient fill and no temperature colour", () => {
    const html = renderToStaticMarkup(
      <TankCutaway tank={tank} stock={[]} equipment={equipment} now={now} />,
    );
    expect(html).not.toContain("raised-bg");
    expect(html).not.toContain("param-temperature");
  });

  it("shows the empty text with no equipment", () => {
    const html = renderToStaticMarkup(
      <TankCutaway tank={tank} stock={[]} equipment={[]} now={now} />,
    );
    expect(html).toContain("No equipment yet.");
    expect(html).not.toContain("data-equipment-callout");
  });

  it("draws one fish shape per fish", () => {
    const html = renderToStaticMarkup(
      <TankCutaway
        tank={tank}
        stock={[
          { species: "Tetra", qty: 3, swimZone: "mid", maxSizeCm: 4 },
          { species: "Pleco", qty: 1, swimZone: "bottom", maxSizeCm: 15 },
        ]}
        equipment={[]}
        now={now}
      />,
    );
    expect(html.match(/data-fish="mid"/g)).toHaveLength(3);
    expect(html.match(/data-fish="bottom"/g)).toHaveLength(1);
  });
});
