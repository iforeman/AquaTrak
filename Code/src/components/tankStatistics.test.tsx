import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { WaterReading } from "../lib/types";
import type { TankSummary } from "../hooks/useTankSummary";
import { fishDensity, type LifeStats, type PlantStats } from "../lib/tankStats";
import { TankStatisticsView, lastTestDate } from "./TankStatistics";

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

const fish: LifeStats = { alive: 5, bought: 3, lastBought: "2026-06-01T00:00:00Z", born: 2, dead: 1, sold: 1 };
const inverts: LifeStats = { alive: 4, bought: 4, lastBought: "2026-05-01T00:00:00Z", born: 0, dead: 0, sold: 0 };
const plants: PlantStats = { alive: 4, bought: 3, lastBought: "2026-06-01T00:00:00Z", multiplied: 2, removed: 1, sold: 1 };
const density = fishDensity([{ qty: 5, sizeCm: 4 }, { qty: 1, sizeCm: 12 }]);
const length = (cm: number) => `${cm} cm`;
const volume = (litres: number) => `${litres} L`;

const render = (s: TankSummary | null, lastDate: string | null = "30/10/2026"): string =>
  renderToStaticMarkup(
    <TankStatisticsView
      s={s}
      lastDate={lastDate}
      fish={fish}
      plants={plants}
      inverts={inverts}
      density={density}
      length={length}
      volume={volume}
    />,
  )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

describe("TankStatisticsView (look)", () => {
  it("renders the four group legends in their group colours", () => {
    const html = render(summary());

    expect(html).toContain("Fish");
    expect(html).toContain("Plants");
    expect(html).toContain("Invertebrates");
    expect(html).toContain("Water");
    expect(html).toContain("font-bold text-[var(--neu-accent-ink)]\">Fish");
    expect(html).toContain("font-bold text-[var(--neu-ok)]\">Plants");
    expect(html).toContain("font-bold text-[var(--neu-bad)]\">Invertebrates");
    expect(html).toContain("font-bold text-[var(--neu-warn)]\">Water");
  });

  it("shows the per-group rows and the fish-density table", () => {
    const html = render(summary());

    expect(html).toContain("Alive");
    expect(html).toContain("Multiplied");
    expect(html).toContain("Tests logged");
    expect(html).toContain("Tasks due");
    expect(html).toContain("64%");
    expect(html).toContain("30/10/2026");
    expect(html).toContain("Fish density");
    expect(html).toContain("<=5 cm");
  });

  it("renders an en-dash for a null bioload and an absent last test", () => {
    const html = render(summary({ bioloadPct: null }), null);

    expect(html).toContain("–");
    expect(html).not.toContain("64%");
  });

  it("shows the empty-state line when the summary is null", () => {
    const html = render(null);

    expect(html).toContain("Select a tank to see its statistics.");
    expect(html).not.toContain("Fish");
  });
});

describe("lastTestDate", () => {
  it("keeps the stored day west of Greenwich", () => {
    vi.stubEnv("TZ", "America/New_York");
    expect(lastTestDate("2026-10-30")).toBe(new Date(2026, 9, 30).toLocaleDateString());
    expect(lastTestDate("2026-10-30T00:00:00Z")).toBe(new Date(2026, 9, 30).toLocaleDateString());
    vi.unstubAllEnvs();
  });
});
