import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import WaterTrends from "./WaterTrends";
import { TrendCard, sparkGeometry } from "./water/TrendCard";
import { DetailTip, TrendDetail, detailRows } from "./water/TrendDetail";
import { seriesOf, trendValues, type TrendPoint } from "./water/trendSeries";
import { DEFAULT_PROFILE } from "../lib/waterProfile";
import type { WaterReading } from "../lib/types";
import trendsSrc from "./WaterTrends.tsx?raw";

const C = { temp: "C", hardness: "dH" } as const;

const reading = (date: string, v: Partial<WaterReading>): WaterReading =>
  ({ id: Number(date.replace(/-/g, "")), tank_id: "t1", date_iso: date, created_at: date, fish_count: 0, fish_deaths: 0,
     algae_level: 0, ammonia: null, nitrite: null, nitrate: null, ph: null, temperature: null, gh: null, kh: null, tds: null,
     phosphate: null, chlorine: null, conductivity: null, co2: null, iron: null, calcium: null, magnesium: null, copper: null,
     oxygen: null, salinity: null, iodine: null, ...v }) as WaterReading;
const readings = [
  reading("2026-11-10", { nitrate: 20.7, ammonia: 0, temperature: 24, gh: 6, tags: '["Water Change"]' }),
  reading("2026-11-07", { nitrate: 22, ammonia: 0, temperature: 24.5 }),
  reading("2026-11-03", { nitrate: 18, ammonia: 0, temperature: 23.5, gh: 5 }),
  reading("2026-10-31", { nitrate: 14, ammonia: 0, temperature: 24 }),
];

function render(profile = DEFAULT_PROFILE) {
  const client = new QueryClient();
  client.setQueryData(["readings", "t1"], readings);
  client.setQueryData(["water-profile", "t1"], profile);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <WaterTrends tankId="t1" range="all" onRange={() => {}} />
    </QueryClientProvider>,
  );
}

describe("seriesOf", () => {
  it("is oldest first, in display units, with the tags", () => {
    const s = seriesOf(readings, "nitrate", C);
    expect(s.map((p) => p.v)).toEqual([14, 18, 22, 20.7]);
    expect(s[0]!.x).toBe(0);
    expect(s[3]!.x).toBe(10);
    expect(s[3]!.tags).toEqual(["Water Change"]);
    expect(seriesOf(readings, "temperature", { temp: "F", hardness: "dH" })[0]!.v).toBe(75.2);
  });
});

describe("the grid", () => {
  const html = render();

  it("shows every Regular test as a card, in the Regular group", () => {
    const regular = html.slice(html.indexOf('aria-label="Regular tests"'), html.indexOf("Ad-Hoc &amp; Monthly Tests"));
    for (const name of ["CO₂", "pH", "Nitrate", "Phosphate", "KH", "Ammonia", "Nitrite", "Temperature", "TDS"]) {
      expect(regular).toContain(`aria-label="${name} trend, open details"`);
    }
    expect(regular).not.toContain('aria-label="GH trend');
  });

  it("card header: name, latest reading with unit, trend badge", () => {
    expect(html).toContain("Nitrate: <span");
    expect(html).toMatch(/Nitrate: <span[^>]*>20\.7 ppm<\/span>/);
    expect(html).toContain("Rising");
    expect(html).toContain("Steady"); // ammonia stays at 0
  });

  it("Ad-Hoc tests with readings sit in the collapsible section; empty ones stay hidden", () => {
    const adhoc = html.slice(html.indexOf("Ad-Hoc &amp; Monthly Tests"));
    expect(adhoc).toContain('aria-label="GH trend, open details"');
    expect(adhoc).not.toContain('aria-label="Iron trend');
    expect(adhoc).toContain("Show Ad-Hoc tests with no readings");
  });

  it("a test moved to Hidden is not charted; one moved to Regular joins the main grid", () => {
    const h = render({ ...DEFAULT_PROFILE, ph: { ...DEFAULT_PROFILE.ph, tier: "hidden" }, gh: { ...DEFAULT_PROFILE.gh, tier: "regular" } });
    expect(h).not.toContain('aria-label="pH trend');
    const regular = h.slice(h.indexOf('aria-label="Regular tests"'), h.indexOf("Ad-Hoc &amp; Monthly Tests"));
    expect(regular).toContain('aria-label="GH trend, open details"');
  });

  it("keeps the All / Week / Month period buttons and opens the drill-down from a card", () => {
    for (const r of ["all", "week", "month"]) expect(html).toContain(`>${r}</button>`);
    expect(trendsSrc).toContain("onOpen={() => setFocus(p)}");
    expect(trendsSrc).toContain("<TrendDetail");
    expect(trendsSrc).not.toContain("<LineChart");
  });

  it("says so when there are no tests", () => {
    const client = new QueryClient();
    client.setQueryData(["readings", "t2"], []);
    const h = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <WaterTrends tankId="t2" range="all" onRange={() => {}} />
      </QueryClientProvider>,
    );
    expect(h).toContain("No water tests yet.");
  });
});

describe("sparkline", () => {
  const pts = (vs: number[]): TrendPoint[] => vs.map((v, i) => ({ date: `d${i}`, x: i, v, tags: [] }));

  it("shades the target band and draws the moving average over the raw dots", () => {
    const g = sparkGeometry(pts([14, 18, 22, 20.7]), { min: 10, max: 25 });
    expect(g.rect).not.toBeNull();
    expect(g.raw).toHaveLength(4);
    expect(g.trend.startsWith("M0,")).toBe(true);
    expect(g.domain[0]).toBeLessThan(10);
    expect(g.domain[1]).toBeGreaterThan(25);
    const html = renderToStaticMarkup(<TrendCard label="Nitrate" unit="ppm" points={pts([14, 18])} band={{ min: 10, max: 25 }} onOpen={() => {}} />);
    expect(html).toContain("data-band");
    expect(html).toContain("data-trend");
  });

  it("keeps a flat 0 ppm series in one place, with a thin band at the 0 target", () => {
    const g = sparkGeometry(pts([0, 0, 0, 0]), { min: 0, max: 0 });
    expect(new Set(g.raw.map((p) => p.y)).size).toBe(1);
    expect(g.raw[0]!.y).toBe(64); // the bottom: 0 is the lowest value in a domain that starts at 0
    expect(g.rect?.h).toBe(2);
  });

  it("marks a latest reading outside the target", () => {
    const html = renderToStaticMarkup(<TrendCard label="Nitrate" unit="ppm" points={pts([30])} band={{ min: 10, max: 25 }} onOpen={() => {}} />);
    expect(html).toContain('data-status="high"');
    expect(renderToStaticMarkup(<TrendCard label="X" unit="" points={[]} band={{ min: null, max: null }} onOpen={() => {}} />))
      .toContain("No readings in this period.");
  });
});

describe("drill-down", () => {
  const points = seriesOf(readings, "nitrate", C);
  const html = renderToStaticMarkup(
    <TrendDetail
      param="nitrate"
      label="Nitrate"
      unit="ppm"
      points={points}
      band={{ min: 10, max: 25 }}
      tabs={[{ param: "nitrate", label: "Nitrate" }, { param: "gh", label: "GH" }]}
      onPick={() => {}}
      onBack={() => {}}
    />,
  );

  it("has Back to All Trends, the trendline modes and tabs for the other tests", () => {
    expect(html).toContain("Back to All Trends");
    for (const m of ["Moving average", "Linear trend", "Raw data only"]) expect(html).toContain(m);
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*>Moving average/);
    expect(html).toMatch(/role="tab" aria-selected="true"[^>]*>Nitrate/);
    expect(html).toContain(">GH</button>");
    expect(html).toContain("Target 10–25 ppm");
  });

  it("shows Min, Max, Average, Net change and % in target for the period", () => {
    expect(html).toContain(">14 ppm<");
    expect(html).toContain(">22 ppm<");
    expect(html).toContain(">18.68 ppm<");
    expect(html).toContain(">+6.7 ppm<");
    expect(html).toContain(">100%<");
  });

  it("each mode gives its own trend values; Raw data only gives none", () => {
    expect(trendValues(points, "avg")).toEqual([14, 16, 18, 20.23]);
    expect(trendValues(points, "linear")?.length).toBe(4);
    expect(detailRows(points, "raw").every((r) => r.trend === null)).toBe(true);
  });

  it("the tooltip gives the date, raw value, trend value and whether it was in the target", () => {
    const row = detailRows(points, "avg")[3]!;
    const tip = renderToStaticMarkup(<DetailTip row={row} unit="ppm" band={{ min: 10, max: 25 }} />);
    expect(tip).toContain("2026-11-10");
    expect(tip).toContain("Reading: 20.7 ppm");
    expect(tip).toContain("Trend: 20.23 ppm");
    expect(tip).toContain("In target range");
    expect(tip).toContain("Water Change");
    const high = renderToStaticMarkup(<DetailTip row={{ ...row, raw: 40 }} unit="ppm" band={{ min: 10, max: 25 }} />);
    expect(high).toContain("Above target (High)");
  });
});
