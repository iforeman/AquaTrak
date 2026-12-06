import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import WaterAlerts from "./WaterAlerts";
import { type WaterReading } from "../lib/types";

const makeReading = (over: Partial<WaterReading> = {}): WaterReading => ({
  id: 1,
  tank_id: "tank-1",
  date_iso: "2026-01-10",
  created_at: "2026-01-10T00:00:00.000Z",
  ammonia: null,
  nitrite: null,
  nitrate: null,
  ph: null,
  temperature: null,
  fish_count: 0,
  fish_deaths: 0,
  algae_level: 0,
  gh: null,
  kh: null,
  tds: null,
  phosphate: null,
  chlorine: null,
  conductivity: null,
  co2: null,
  iron: null,
  calcium: null,
  magnesium: null,
  copper: null,
  oxygen: null,
  salinity: null,
  iodine: null,
  ...over,
});

describe("WaterAlerts", () => {
  it("lists a nitrite over 0.25 as a danger and shows its text", () => {
    const html = renderToStaticMarkup(<WaterAlerts reading={makeReading({ nitrite: 1 })} />);
    expect(html).toContain('aria-label="Water warnings"');
    expect(html).toContain("Nitrite over 0.25 ppm may be dangerous for your fish.");
  });

  it("shows 'No water warnings.' for a null reading", () => {
    const html = renderToStaticMarkup(<WaterAlerts reading={null} />);
    expect(html).toContain("No water warnings.");
  });

  it("shows 'No water warnings.' for a reading with no alerts", () => {
    const html = renderToStaticMarkup(<WaterAlerts reading={makeReading()} />);
    expect(html).toContain("No water warnings.");
  });
});
