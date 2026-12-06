import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  EquipmentTypePicker, EquipmentTabs, EquipmentSpecFields, EquipmentTrackerEditor, EquipmentTrackerList, PlaceSelect,
  equipmentTabKeys, rowsForTab, unitLabel, toDisplay, fromDisplay, placeOptions, trackerLevel, trackerText,
} from "./EquipmentParts";
import { defaultTrackers, type TrackerStatus } from "../../lib/equipmentTypes";

const metric = { volume: "L", temp: "C" } as const;
const imperial = { volume: "usgal", temp: "F" } as const;
const noop = () => {};

describe("EquipmentTypePicker", () => {
  it("shows a checkbox for each of the 11 types in two groups, ticking the selected ones", () => {
    const html = renderToStaticMarkup(<EquipmentTypePicker selected={["heater", "uv"]} onChange={noop} />);
    expect(html.match(/type="checkbox"/g)).toHaveLength(11);
    expect(html).toContain("High-tech planted equipment");
    for (const label of ["Filters", "Lights", "Heaters", "Pumps (Return/Wave)", "Auto-Dosing Systems",
      "RO/DI Water Filtration Unit", "Surface Skimmer", "Cooling Fan / Chiller", "Controllers &amp; Monitors",
      "UV Sterilizer", "Auto Top-Off (ATO)"]) {
      expect(html).toContain(label);
    }
    expect(html.match(/checked=""/g)).toHaveLength(2);
    expect(html).toMatch(/checked="" value="heater"/);
  });
});

describe("EquipmentTabs", () => {
  const rows = [{ category: "uv" }, { category: "filter" }, { category: "media" }, { category: "heater" }];
  it("lists All, then each type present in catalogue order (old categories folded in)", () => {
    expect(equipmentTabKeys(rows)).toEqual(["all", "filter", "heater", "uv"]);
    expect(equipmentTabKeys([])).toEqual(["all"]);
    expect(rowsForTab(rows, "filter")).toHaveLength(2);
    expect(rowsForTab(rows, "all")).toHaveLength(4);
  });
  it("renders a tablist with counts and marks the active tab", () => {
    const html = renderToStaticMarkup(<EquipmentTabs rows={rows} active="filter" onSelect={noop} />);
    expect(html).toContain('role="tablist"');
    expect(html.match(/role="tab"/g)).toHaveLength(4);
    expect(html).toMatch(/aria-selected="true"[^>]*>Filters <span[^>]*>2<\/span>/);
    expect(html).toContain("UV Sterilizer");
  });
});

describe("units", () => {
  it("labels flow, volume and temperature in the user's units", () => {
    expect(unitLabel("flow", metric)).toBe("L/h");
    expect(unitLabel("flow", imperial)).toBe("US gal/h");
    expect(unitLabel("temp", imperial)).toBe("°F");
    expect(unitLabel("W", imperial)).toBe("W");
  });
  it("converts to display and back to metric", () => {
    expect(toDisplay("temp", 25, imperial)).toBe(77);
    expect(fromDisplay("temp", 77, imperial)).toBeCloseTo(25, 5);
    expect(toDisplay("flow", 378.5411784, imperial)).toBe(100);
    expect(fromDisplay("volume", 10, imperial)).toBeCloseTo(37.854, 2);
    expect(fromDisplay("W", 50, imperial)).toBe(50);
  });
});

describe("EquipmentSpecFields", () => {
  it("renders the filter's fields with units, multi-select chips and stored values", () => {
    const html = renderToStaticMarkup(
      <EquipmentSpecFields category="filter" specs={{ flow_lph: 1200, media_types: ["Bio"] }} prefs={metric} onChange={noop} />,
    );
    expect(html).toContain("Filters details");
    expect(html).toContain("Flow rate (L/h)");
    expect(html).toContain("Media volume (L)");
    expect(html).toMatch(/id="spec-flow_lph"[^>]*value="1200"/);
    expect(html).toMatch(/checked="" value="Bio"/);
    expect(html).not.toMatch(/checked="" value="Chemical"/);
  });
  it("shows the heater target in °F for imperial users", () => {
    const html = renderToStaticMarkup(<EquipmentSpecFields category="heater" specs={{ target_c: 25 }} prefs={imperial} onChange={noop} />);
    expect(html).toContain("Temperature target (°F)");
    expect(html).toMatch(/id="spec-target_c"[^>]*value="77"/);
  });
  it("renders selects with their options", () => {
    const html = renderToStaticMarkup(<EquipmentSpecFields category="pump" specs={{ mode: "Reef" }} prefs={metric} onChange={noop} />);
    expect(html).toContain('<option value="Pulse">Pulse</option>');
    expect(html).toMatch(/<option value="Reef" selected="">Reef<\/option>/);
  });
  it("renders nothing for a type with no fields", () => {
    expect(renderToStaticMarkup(<EquipmentSpecFields category="other" specs={{}} prefs={metric} onChange={noop} />)).toBe("");
  });
});

describe("trackers", () => {
  it("edits each tracker's interval, with a week day option only for filter media", () => {
    const f = renderToStaticMarkup(<EquipmentTrackerEditor category="filter" trackers={defaultTrackers("filter")} onChange={noop} />);
    expect(f).toContain("Media rinse / replacement");
    expect(f).toMatch(/id="tracker-media_rinse-days"[^>]*value="30"/);
    expect(f).toContain('id="tracker-media_rinse-weekday"');
    expect(f).toContain(">Saturday<");
    const uv = renderToStaticMarkup(<EquipmentTrackerEditor category="uv" trackers={defaultTrackers("uv")} onChange={noop} />);
    expect(uv).toContain("Quartz sleeve descale &amp; clean");
    expect(uv).toContain("UV-C bulb replacement");
    expect(uv).toContain("Replacement");
    expect(uv).not.toContain("weekday");
  });
  it("lists statuses with a badge and a Done button each", () => {
    const s: TrackerStatus[] = [
      { key: "a", label: "Membrane flush", kind: "maintenance", dueIso: "2026-11-01", daysToDue: -3, overdue: true },
      { key: "b", label: "Cartridges", kind: "replacement", dueIso: "2026-11-20", daysToDue: 12, overdue: false },
    ];
    const html = renderToStaticMarkup(<EquipmentTrackerList statuses={s} onDone={noop} />);
    expect(html).toContain("overdue 3d");
    expect(html).toContain("due in 12d");
    expect(html.match(/>Done<\/button>/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Mark Membrane flush done"');
    expect(trackerLevel(s[0]!)).toBe("danger");
    expect(trackerLevel({ ...s[1]!, daysToDue: 5 })).toBe("caution");
    expect(trackerText({ ...s[1]!, daysToDue: 0 })).toBe("due today");
  });
});

describe("PlaceSelect", () => {
  it("offers every aquarium, then the Storeroom and the Pantry", () => {
    expect(placeOptions([{ id: "t1", name: "Nano" }])).toEqual([
      { value: "tank:t1", label: "Nano" },
      { value: "storeroom", label: "Storeroom" },
      { value: "pantry", label: "Pantry" },
    ]);
    const html = renderToStaticMarkup(<PlaceSelect tanks={[{ id: "t1", name: "Nano" }]} value={{ kind: "pantry" }} onChange={noop} />);
    expect(html).toMatch(/<option value="pantry" selected="">Pantry<\/option>/);
  });
});
