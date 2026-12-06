import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const settings = vi.hoisted(() => ({} as Record<string, string>));
vi.mock("../lib/repos/settings", () => ({
  settingsRepo: { get: vi.fn(async (k: string, d: string) => settings[k] ?? d) },
}));
vi.mock("../lib/repos/tanks", () => ({
  tanksRepo: { get: vi.fn(async () => ({ id: "t1", name: "River", tank_type: "Planted", shape: null, dims_json: null, vol_total_litres: 60, setup_date: null, notes: null })) },
}));
vi.mock("../lib/repos/stock", () => ({
  stockRepo: { listByTank: vi.fn(async () => [{ tank_id: "t1", fish_id: "Neon Tetra", qty: 6, male_qty: 2, female_qty: 3 }]) },
}));
vi.mock("../lib/repos/plantStock", () => ({ plantStockRepo: { listByTank: vi.fn(async () => []) } }));
vi.mock("../lib/repos/readings", () => ({
  readingsRepo: { listByTank: vi.fn(async () => [{ id: 1, tank_id: "t1", date_iso: "2026-11-04", nitrite: 1 }]) },
}));
vi.mock("../lib/repos/equipment", () => ({
  equipmentRepo: { listByTank: vi.fn(async () => [{ name: "Heater", watts: 10, hours_per_day: 10, qty: 1 }]) },
}));
vi.mock("../lib/repos/budget", () => ({
  budgetRepo: { allRows: vi.fn(async () => [{ kind: "expense", line: "x", label: "Food", category: "Food", unitPrice: 5, quantity: 2, dateIso: "2026-11-01", tankId: "t1" }]) },
}));
vi.mock("../lib/repos/fertiliser", () => ({ fertiliserRepo: { listPlans: vi.fn(async () => []), listRecipes: vi.fn(async () => []) } }));
vi.mock("../lib/catalog", () => ({ fishCatalog: vi.fn(async () => []) }));

import { loadTankReport, TankReportView } from "./TankReport";

const render = async () => {
  const data = await loadTankReport("t1");
  return renderToStaticMarkup(<TankReportView data={data!} today="2026-11-04" />);
};

describe("TankReport (T112)", () => {
  beforeEach(() => { for (const k of Object.keys(settings)) delete settings[k]; });

  it("renders the heading, the water test section and the print button", async () => {
    const html = await render();
    expect(html).toContain("Aquarium report — River");
    expect(html).toContain("Latest water test");
    expect(html).toContain("Print or save PDF");
    expect(html).toContain("♂ 2 · ♀ 3");
    expect(html).toContain("Costs"); // on by default
  });

  it("leaves out Costs when report_include_costs is 0", async () => {
    settings.report_include_costs = "0";
    expect(await render()).not.toContain("Costs");
  });
});
