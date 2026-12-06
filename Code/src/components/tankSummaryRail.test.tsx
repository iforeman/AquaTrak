import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { WaterReading } from "../lib/types";
import type { TankSummary } from "../hooks/useTankSummary";
import { TankSummaryView, neighbourIndex } from "./TankSummaryRail";

const pills = (html: string): string[] =>
  [...html.matchAll(/<dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => m[1]!);

const reading = (o: Partial<WaterReading> = {}): WaterReading => ({
  id: 1,
  tank_id: "t",
  date_iso: "2026-10-30T00:00:00Z",
  created_at: "2026-10-30T00:00:00Z",
  ammonia: null,
  nitrite: null,
  nitrate: null,
  ph: 7.2,
  temperature: 26,
  fish_count: 5,
  fish_deaths: 0,
  algae_level: 0,
  gh: 8,
  kh: 4,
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
  ...o,
});

const summary = (o: Partial<TankSummary> = {}): TankSummary => ({
  fishSpecies: 2,
  fishTotal: 5,
  juveniles: 1,
  bioloadPct: 64,
  plantSpecies: 3,
  plantTotal: 4,
  readingsCount: 1,
  last: reading(),
  dueCount: 2,
  ...o,
});

describe("TankSummaryView (look)", () => {
  it("shows the volume, bioload %, fish count and the warn-tinted 'tasks due' chip", () => {
    const html = renderToStaticMarkup(
      <TankSummaryView volume="60 L" temp="26 °C" s={summary()} />,
    );

    expect(html).toContain("60 L");
    expect(html).toContain("64%");
    expect(pills(html)[1]).toBe("5"); // the Fish row
    expect(html).toContain("Tasks due 2");
    expect(html).toContain("text-[var(--neu-warn)]");
  });

  it("renders every pill as an en-dash and mutes the chip when the summary is null", () => {
    const html = renderToStaticMarkup(<TankSummaryView volume="" temp={null} s={null} />);

    const values = pills(html);
    expect(values).toHaveLength(8);
    expect(values.every((v) => v === "–")).toBe(true);
    expect(html).toContain("Tasks due 0");
    expect(html).not.toContain("text-[var(--neu-warn)]");
    expect(html).toContain("text-[var(--neu-text-muted)]");
  });
});

describe("neighbourIndex", () => {
  it("steps and wraps round", () => {
    expect(neighbourIndex(1, 1, 3)).toBe(2);
    expect(neighbourIndex(2, 1, 3)).toBe(0);
    expect(neighbourIndex(0, -1, 3)).toBe(2);
  });

  it("lands on an end with no selection", () => {
    expect(neighbourIndex(-1, 1, 3)).toBe(0);
    expect(neighbourIndex(-1, -1, 3)).toBe(2);
  });
});
