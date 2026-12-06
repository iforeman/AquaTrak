import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { EquipmentTable, EQUIPMENT_COLUMNS, equipmentColumns, equipmentListRow, sortEquipmentRows, type EquipmentListRow } from "./EquipmentTable";
import equipment from "../../screens/Equipment.tsx?raw";

const NOW = new Date("2026-11-13T12:00:00");
const item = (id: number, category: string, name: string, model: string | null, purchase: string | null, qty: number | null = 1) => ({
  id,
  category,
  name,
  model,
  qty,
  trackers_json: null,
  purchase_date_iso: purchase,
  created_at: "2026-11-01T00:00:00Z",
});
const ROWS = [
  item(1, "filter", "Eheim 2213", "2213", "2026-09-01"),
  item(2, "heater", "AquaTherm", null, "2026-11-10", 3),
  item(3, "light", "Fluval Plant", "3.0", "2026-11-12"),
];

const row = (over: Partial<EquipmentListRow>): EquipmentListRow => ({ id: 0, type: "Filter", name: "x", model: "", qty: 1, place: "", due: null, ...over });
const due = (daysToDue: number) => ({ key: "k", label: "Clean", kind: "maintenance" as const, dueIso: "2026-11-20", daysToDue, overdue: daysToDue < 0 });

describe("equipmentListRow", () => {
  it("gives the type label, name, model and the soonest tracker", () => {
    const r = equipmentListRow(ROWS[0]!, NOW);
    expect(r.type).toBe("Filters"); // the catalogue's type label
    expect(r.name).toBe("Eheim 2213");
    expect(r.model).toBe("2213");
    expect(r.due).not.toBeNull();
    expect(r.due!.daysToDue).toBeLessThan(0); // a filter bought in September is overdue a clean
  });

  it("carries the quantity (1 when blank or 0) and the place it is given", () => {
    expect(equipmentListRow(ROWS[1]!, NOW).qty).toBe(3);
    expect(equipmentListRow({ ...ROWS[0]!, qty: null }, NOW).qty).toBe(1);
    expect(equipmentListRow({ ...ROWS[0]!, qty: 0 }, NOW).qty).toBe(1);
    expect(equipmentListRow(ROWS[0]!, NOW).place).toBe("");
    expect(equipmentListRow(ROWS[0]!, NOW, "Pantry").place).toBe("Pantry");
  });

  it("blank name reads Unnamed, no model reads empty", () => {
    const r = equipmentListRow({ ...ROWS[1]!, name: "" }, NOW);
    expect(r.name).toBe("Unnamed");
    expect(r.model).toBe("");
  });
});

describe("sortEquipmentRows", () => {
  const list = [
    row({ id: 1, type: "Light", name: "beta", model: "Z", due: due(10) }),
    row({ id: 2, type: "filter", name: "Alpha", model: "", due: due(-3) }),
    row({ id: 3, type: "Heater", name: "gamma", model: "a", due: null }),
  ];
  const ids = (l: EquipmentListRow[]) => l.map((r) => r.id);

  it("sorts text columns ignoring case, both ways", () => {
    expect(ids(sortEquipmentRows(list, "name", "asc"))).toEqual([2, 1, 3]);
    expect(ids(sortEquipmentRows(list, "name", "desc"))).toEqual([3, 1, 2]);
    expect(ids(sortEquipmentRows(list, "type", "asc"))).toEqual([2, 3, 1]);
  });

  it("sorts maintenance due soonest first (overdue on top)", () => {
    expect(ids(sortEquipmentRows(list, "due", "asc"))).toEqual([2, 1, 3]);
    expect(ids(sortEquipmentRows(list, "due", "desc"))).toEqual([1, 2, 3]);
  });

  it("sorts QTY as a number and Aquarium as text", () => {
    const l = [row({ id: 1, qty: 10, place: "storeroom" }), row({ id: 2, qty: 2, place: "Big tank" }), row({ id: 3, qty: 1, place: "Pantry" })];
    expect(ids(sortEquipmentRows(l, "qty", "asc"))).toEqual([3, 2, 1]);
    expect(ids(sortEquipmentRows(l, "qty", "desc"))).toEqual([1, 2, 3]);
    expect(ids(sortEquipmentRows(l, "place", "asc"))).toEqual([2, 3, 1]);
  });

  it("keeps blanks (no model, no tracker) last either way, and never changes the input", () => {
    expect(ids(sortEquipmentRows(list, "model", "asc"))).toEqual([3, 1, 2]);
    expect(ids(sortEquipmentRows(list, "model", "desc"))).toEqual([1, 3, 2]);
    expect(ids(list)).toEqual([1, 2, 3]);
  });
});

describe("EquipmentTable", () => {
  const html = (expanded: number[] = [], place?: (i: (typeof ROWS)[number]) => string) =>
    renderToStaticMarkup(
      <EquipmentTable
        rows={ROWS}
        now={NOW}
        expanded={new Set(expanded)}
        onToggle={() => {}}
        subtitle={(i) => (i.id === 1 ? "250 L/h" : "")}
        place={place}
        renderDetail={(i) => <p>DETAIL {i.name}</p>}
      />,
    );
  const inOrder = (h: string, labels: string[]) => {
    const at = labels.map((l) => h.indexOf(`${l}</button></th>`));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  };

  it("has the five columns in order: Type, Name, Model, QTY, Maintenance due", () => {
    expect(EQUIPMENT_COLUMNS.map((c) => c.label)).toEqual(["Type", "Name", "Model", "QTY", "Maintenance due"]);
    const h = html();
    expect(h).toContain('<table aria-label="Equipment"');
    inOrder(h, ["Type", "Name", "Model", "QTY", "Maintenance due"]);
    expect(h).not.toContain("Aquarium</button></th>");
  });

  it("with a place, an Aquarium column after Name shows where each item is", () => {
    expect(equipmentColumns(true).map((c) => c.label)).toEqual(["Type", "Name", "Aquarium", "Model", "QTY", "Maintenance due"]);
    expect(equipmentColumns(false).map((c) => c.label)).toEqual(["Type", "Name", "Model", "QTY", "Maintenance due"]);
    const h = html([], (i) => (i.id === 1 ? "Storeroom" : i.id === 2 ? "Pantry" : "Reef 120"));
    inOrder(h, ["Type", "Name", "Aquarium", "Model", "QTY", "Maintenance due"]);
    for (const p of ["Storeroom", "Pantry", "Reef 120"]) expect(h).toContain(`<td>${p}</td>`);
    expect(h.match(/<th scope="col" aria-sort="none"/g)).toHaveLength(6);
  });

  it("shows each item's quantity", () => {
    const h = html();
    expect(h).toContain('<td class="tabular-nums">3</td>');
    expect(h.match(/<td class="tabular-nums">1<\/td>/g)).toHaveLength(2);
  });

  it("one row per item with its type, name, model (— when none) and due badge", () => {
    const h = html();
    expect(h.match(/<button type="button" aria-expanded="false"/g)).toHaveLength(3);
    for (const t of ["Filters", "Heaters", "Lights", "Eheim 2213", "AquaTherm", "Fluval Plant", "2213", "3.0"]) expect(h).toContain(t);
    expect(h).toMatch(/overdue \d+d/);
    expect(h).toContain("<td>—</td>"); // the heater has no model
    expect(h).toContain("250 L/h");
  });

  it("a name opens its detail in a full-width row below it", () => {
    expect(html()).not.toContain("DETAIL");
    const h = html([2]);
    expect(h).toContain('aria-expanded="true"');
    expect(h).toContain('<td colSpan="5"><p>DETAIL AquaTherm</p></td>');
    expect(h).not.toContain("DETAIL Eheim");
  });

  it("every heading sorts", () => {
    expect(html().match(/<th scope="col" aria-sort="none"/g)).toHaveLength(5);
  });
});

describe("the Equipment screen uses the list", () => {
  it("draws EquipmentTable instead of one card per item", () => {
    expect(equipment).toContain("import { EquipmentTable } from '../components/equipment/EquipmentTable';");
    expect(equipment).toMatch(/<EquipmentTable\s+rows=\{shown\}/);
    expect(equipment).not.toContain("shown.map((item)");
    expect(equipment).toContain("<FluidContainer>");
  });

  it("All equipment passes the place, so only it shows the Aquarium column", () => {
    expect(equipment).toContain("place={mode === 'all' ? placeName : undefined}");
    expect(equipment).not.toMatch(/subtitle=\{[^\n]*placeName/);
  });

  it("an open row still has trackers, details, Edit, remove and Move to", () => {
    const detail = equipment.slice(equipment.indexOf("renderDetail={(item) => {"));
    for (const s of ["<EquipmentTrackerList", 'label="Supplier"', "openEdit(item)", "openRemove(item)", '<PlaceSelect label="Move to"']) {
      expect(detail).toContain(s);
    }
  });
});
