import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { filterEquipment } from "./EquipmentParts";
import { EquipmentTable } from "./EquipmentTable";
import screenSrc from "../../screens/Equipment.tsx?raw";

const item = (id: number, category: string, name: string | null, model: string | null = null) =>
  ({ id, category, name, model, brand: null, qty: 1, trackers_json: null, purchase_date_iso: null, created_at: "2026-01-01" });
const rows = [item(1, "filter", "Canister", "FX-240"), item(2, "heater", "Jager heater"), item(3, "heater", null)];

describe("dense Equipment (37-dense-01)", () => {
  it("filters by any number of types and by name or model; no type means all", () => {
    const ids = (types: string[], q = "") => filterEquipment(rows, new Set(types), q).map((r) => r.id);
    expect(ids([])).toEqual([1, 2, 3]);
    expect(ids(["heater"])).toEqual([2, 3]);
    expect(ids(["heater", "filter"])).toEqual([1, 2, 3]);
    expect(ids([], "  fx-2 ")).toEqual([1]);
    expect(ids(["heater"], "JAGER")).toEqual([2]);
    expect(ids(["no-longer-listed"])).toEqual([1, 2, 3]); // a type whose last item went away must not hide everything
  });

  it("fixes the column widths and puts the specs beside the name", () => {
    const html = renderToStaticMarkup(
      <EquipmentTable rows={rows} now={new Date("2026-12-01")} expanded={new Set()} onToggle={() => {}}
        renderDetail={() => null} subtitle={() => "3 W"} place={() => "Pantry"} />,
    );
    expect(html).toContain("dense-table");
    expect(html.match(/<col /g)).toHaveLength(6);
    expect(html).toMatch(/<span[^>]*>[^<]*(?:<!-- -->)?\s*·?\s*(?:<!-- -->)?3 W/);
    expect(html).not.toMatch(/<div[^>]*>3 W/);
  });

  it("the screen uses the filter row, not the pill cloud", () => {
    for (const s of ["<PageHeader", "<FilterToolbar", "<FilterMenu", "filterEquipment("]) expect(screenSrc).toContain(s);
    expect(screenSrc).not.toContain("<EquipmentTabs");
    expect(screenSrc).not.toContain("<SectionHeader\n        title={tank");
  });
});
