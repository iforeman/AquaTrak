import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  WaterTestTable, WaterTestHistory, waterTestRows, generalLevel, historyColumns, historyCell,
  WATER_TEST_FIELDS, type WaterTestField,
} from "./WaterTestTable";
import type { WaterReading } from "../../lib/types";
import screen from "../../screens/WaterTest.tsx?raw";

const LABELS = { temperature: "Temperature", kh: "KH", conductivity: { label: "Conductivity", unit: "µS/cm" }, salinity: { label: "Salinity", unit: "ppt" } };
const blank = Object.fromEntries(WATER_TEST_FIELDS.map((f) => [f, ""])) as Record<WaterTestField, string>;

const reading = (id: number, date: string, over: Partial<WaterReading>): WaterReading =>
  ({
    id, tank_id: "t1", date_iso: date, created_at: date,
    ...Object.fromEntries(WATER_TEST_FIELDS.map((f) => [f, null])),
    fish_count: 0, fish_deaths: 0, algae_level: 0,
    ...over,
  }) as unknown as WaterReading;

describe("waterTestRows", () => {
  it("lists every test once, in form order, grouped", () => {
    const rows = waterTestRows(LABELS, "C", "dH");
    expect(rows.map((r) => r.name)).toEqual([...WATER_TEST_FIELDS]);
    expect([...new Set(rows.map((r) => r.group))]).toEqual(["Nitrogen cycle", "Core", "Nutrients and gases", "Minerals and other"]);
  });

  it("gives each its unit and safe range in the user's units", () => {
    const byName = (u: "C" | "F", h: "dH" | "ppm") => Object.fromEntries(waterTestRows(LABELS, u, h).map((r) => [r.name, r]));
    const c = byName("C", "dH");
    expect(c.nitrate!.unit).toBe("ppm");
    expect(c.nitrate!.safe).toBe("0–20 ppm");
    expect(c.nitrite!.safe).toBe("0 ppm");
    expect(c.ph!.unit).toBe("");
    expect(c.ph!.safe).toBe("6.5–7.5");
    expect(c.temperature!.unit).toBe("°C");
    expect(c.kh!.safe).toBe("4–8 °KH");
    expect(c.chlorine!.safe).toBe("");
    const f = byName("F", "ppm");
    expect(f.temperature!.unit).toBe("°F");
    expect(f.gh!.unit).toBe("mg/L");
    expect(f.gh!.safe).toMatch(/^71\.\d+–214\.\d+ mg\/L$/); // 4–12 °dH in mg/L
  });

  it("uses the user's own names for temperature, KH, conductivity and salinity", () => {
    const rows = waterTestRows({ ...LABELS, kh: "Alkalinity", salinity: { label: "Salt", unit: "SG" } }, "C", "dH");
    expect(rows.find((r) => r.name === "kh")!.label).toBe("Alkalinity");
    expect(rows.find((r) => r.name === "salinity")!.unit).toBe("SG");
  });
});

describe("generalLevel", () => {
  it("rates a typed value against the general range, nothing for blanks, junk or no range", () => {
    expect(generalLevel("nitrate", "10")).toBe("safe");
    expect(generalLevel("nitrate", "30")).toBe("caution");
    expect(generalLevel("nitrate", "80")).toBe("danger");
    expect(generalLevel("nitrate", "")).toBeNull();
    expect(generalLevel("nitrate", "lots")).toBeNull();
    expect(generalLevel("chlorine", "0.1")).toBeNull();
  });
  it("rates GH / KH by the converted °dH", () => {
    expect(generalLevel("kh", "107", "6")).toBe("safe");
  });
});

describe("WaterTestTable", () => {
  const rows = waterTestRows(LABELS, "C", "dH");
  const html = renderToStaticMarkup(
    <WaterTestTable
      rows={rows}
      values={{ ...blank, nitrate: "30" }}
      onChange={() => {}}
      status={(n) => (n === "nitrate" ? <b>STATUS</b> : null)}
      note={(n) => (n === "ammonia" ? "NH3 NOTE" : null)}
    />,
  );

  it("has the columns Parameter, Reading, Unit, Safe range, Status", () => {
    const at = ["Parameter", "Reading", "Unit", "Safe range", "Status"].map((l) => html.indexOf(`>${l}</th>`));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("one row per test with its labelled input, unit, range and status; section rows between groups", () => {
    for (const f of WATER_TEST_FIELDS) expect(html).toMatch(new RegExp(`<label for="${f}">[^<]+</label></th><td[^>]*><input id="${f}"`));
    expect(html.match(/scope="colgroup"/g)).toHaveLength(4);
    expect(html).toContain('value="30"');
    expect(html).toContain("0–20 ppm");
    expect(html).toContain("<b>STATUS</b>");
    expect(html).toContain("NH3 NOTE");
  });
});

describe("history", () => {
  const list = [
    reading(2, "2026-11-12T09:00:00Z", { nitrate: 40.5, temperature: 25, kh: 6 }),
    reading(1, "2026-11-01T09:00:00Z", { nitrate: 10, ammonia: 0 }),
  ];

  it("only has columns for tests taken at least once, in form order", () => {
    expect(historyColumns(list)).toEqual(["ammonia", "nitrate", "temperature", "kh"]);
    expect(historyColumns([])).toEqual([]);
  });

  it("shows cells in the user's units", () => {
    expect(historyCell(list[0]!, "temperature", "F", "dH")).toBe("77");
    expect(historyCell(list[0]!, "kh", "C", "ppm")).toBe("107.1");
    expect(historyCell(list[0]!, "ammonia", "C", "dH")).toBe("");
    expect(historyCell(list[1]!,"ammonia", "C", "dH")).toBe("0");
  });

  it("renders Date then the columns, newest first, a badge on values outside the safe range", () => {
    const h = renderToStaticMarkup(<WaterTestHistory readings={list} rows={waterTestRows(LABELS, "C", "dH")} tempUnit="C" hardness="dH" />);
    expect(h).toContain('aria-label="Past water tests"');
    expect(h.indexOf("2026-11-12")).toBeLessThan(h.indexOf("2026-11-01"));
    expect(h).toMatch(/data-level="danger"[^>]*><span data-level-dot[^>]*><\/span>40\.5</);
    expect(h).toContain(">—</td>"); // no ammonia on the newer test
    expect(h).not.toContain("Show all");
  });

  it("keeps pH's case in the uppercase heading row (Issues 04 review)", () => {
    const h = renderToStaticMarkup(<WaterTestHistory readings={[reading(1, "2026-11-01T09:00:00Z", { ph: 7 })]} rows={waterTestRows(LABELS, "C", "dH")} tempUnit="C" hardness="dH" />);
    expect(h).toContain('<span class="normal-case">pH</span>');
  });

  it("shows the newest 10 with a Show all button for more, and a note when there are none", () => {
    const many = Array.from({ length: 12 }, (_, i) => reading(i + 1, `2026-10-${String(i + 10).padStart(2, "0")}T09:00:00Z`, { ph: 7 }));
    const h = renderToStaticMarkup(<WaterTestHistory readings={many} rows={waterTestRows(LABELS, "C", "dH")} tempUnit="C" hardness="dH" />);
    expect(h.match(/<th scope="row"/g)).toHaveLength(10);
    expect(h).toContain("Show all 12 tests");
    expect(renderToStaticMarkup(<WaterTestHistory readings={[]} rows={[]} tempUnit="C" hardness="dH" />)).toContain("No water tests yet.");
  });
});

describe("the Water Test screen uses the lists", () => {
  it("draws the inputs with WaterTestTable and the past tests with WaterTestHistory", () => {
    expect(screen.match(/<WaterTestTable/g)).toHaveLength(2); // main tests and More tests
    expect(screen).toContain("<WaterTestHistory readings={readings ?? []}");
    expect(screen).not.toContain("<Input");
    expect(screen).toContain("hardnessInputToDh(formData[field], hardness)");
  });
});
