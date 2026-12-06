import { describe, it, expect } from "vitest";
import {
  EQUIPMENT_TYPES, PICKER_TYPES, typeOf, parseSpecs, cleanSpecs, specsToJson, defaultTrackers, parseTrackers,
  markTrackerDone, trackerStatus, rowTrackerStatuses, specsSummary, placeOf, placeColumns, placeValue,
  placeFromValue, trackersToJson,
} from "./equipmentTypes";

const fieldKeys = (k: string) => typeOf(k).fields.map((f) => f.key);
const trackerLabels = (k: string) => typeOf(k).trackers.map((t) => `${t.kind}:${t.label}`);

describe("equipment catalogue (equip.docx)", () => {
  it("offers the 5 core and 6 high-tech types in the picker, in the document's order", () => {
    expect(PICKER_TYPES.map((t) => t.key)).toEqual([
      "filter", "light", "heater", "pump", "doser", "rodi", "skimmer", "cooling", "controller", "uv", "ato",
    ]);
    expect(PICKER_TYPES.filter((t) => t.group === "core")).toHaveLength(5);
    expect(PICKER_TYPES.filter((t) => t.group === "hightech")).toHaveLength(6);
    expect(new Set(EQUIPMENT_TYPES.map((t) => t.key)).size).toBe(EQUIPMENT_TYPES.length);
  });

  it("gives each core type its unique metric fields", () => {
    expect(fieldKeys("filter")).toEqual(["filter_type", "flow_lph", "media_volume_l", "media_types"]);
    expect(typeOf("filter").fields[3]!.options).toEqual(["Chemical", "Bio", "Mechanical"]);
    expect(fieldKeys("light")).toEqual(["watts", "channels", "intensity_pct", "photoperiod_h"]);
    expect(typeOf("light").fields[1]!.options).toEqual(["RGB", "UV", "White"]);
    expect(fieldKeys("heater")).toEqual(["watts", "target_c"]);
    expect(typeOf("heater").fields[1]!.unit).toBe("temp");
    expect(fieldKeys("pump")).toEqual(["flow_lph", "pump_type", "mode"]);
    expect(typeOf("pump").fields[2]!.options).toEqual(["Pulse", "Constant", "Reef"]);
    expect(fieldKeys("doser")).toEqual(["heads", "dose_ml_day", "chemicals"]);
    expect(typeOf("doser").fields[0]).toMatchObject({ min: 1, max: 4 });
  });

  it("gives each high-tech type its fields", () => {
    expect(fieldKeys("rodi")).toEqual(["output_l_day", "tds_in_ppm", "tds_out_ppm", "stages"]);
    expect(typeOf("rodi").fields[3]).toMatchObject({ min: 3, max: 6 });
    expect(fieldKeys("skimmer")).toEqual(["flow_lph", "skimmer_type", "watts"]);
    expect(fieldKeys("cooling")).toEqual(["max_temp_c", "capacity_l", "capacity_btu", "watts"]);
    expect(fieldKeys("controller")).toEqual(["metrics", "low_cutoff", "high_cutoff", "outlets"]);
    expect(typeOf("controller").fields[0]!.options).toEqual(["pH", "Temp", "ORP"]);
    expect(fieldKeys("uv")).toEqual(["lamp_watts", "flow_lph", "mounting"]);
    expect(fieldKeys("ato")).toEqual(["sensor_type", "reservoir_l", "head_m"]);
    expect(typeOf("ato").fields[0]!.options).toEqual(["Optical", "Float", "Pressure"]);
  });

  it("gives core types one maintenance tracker and high-tech types maintenance + replacement", () => {
    expect(trackerLabels("filter")).toEqual(["maintenance:Media rinse / replacement"]);
    expect(typeOf("filter").trackers[0]!.allowWeekday).toBe(true);
    expect(trackerLabels("light")).toEqual(["maintenance:Diode / fixture clean"]);
    expect(trackerLabels("heater")).toEqual(["maintenance:Calibration / sensor check"]);
    expect(trackerLabels("pump")).toEqual(["maintenance:Impeller blockage clean"]);
    expect(trackerLabels("doser")).toEqual(["maintenance:Liquid reservoir refill"]);
    for (const t of PICKER_TYPES.filter((x) => x.group === "hightech")) {
      expect(t.trackers.map((x) => x.kind)).toEqual(["maintenance", "replacement"]);
    }
    expect(trackerLabels("uv")).toContain("replacement:UV-C bulb replacement");
    expect(trackerLabels("rodi")).toContain("replacement:Sediment, carbon & DI resin cartridges");
  });

  it("maps old and unknown categories onto a type", () => {
    expect(typeOf("media").key).toBe("filter");
    expect(typeOf("dose").key).toBe("doser");
    expect(typeOf("Filtration").key).toBe("filter");
    expect(typeOf("air").key).toBe("air");
    expect(typeOf("whatever").key).toBe("other");
    expect(typeOf(null).key).toBe("other");
  });
});

describe("specs", () => {
  it("parses JSON safely", () => {
    expect(parseSpecs('{"flow_lph":800}')).toEqual({ flow_lph: 800 });
    expect(parseSpecs("{broken")).toEqual({});
    expect(parseSpecs("[1,2]")).toEqual({});
    expect(parseSpecs(null)).toEqual({});
  });

  it("keeps only the type's fields, clamps numbers and drops bad options", () => {
    expect(
      cleanSpecs("doser", { heads: 9, dose_ml_day: "12.5", chemicals: ["Iron", "Gold"], flow_lph: 100 }),
    ).toEqual({ heads: 4, dose_ml_day: 12.5, chemicals: ["Iron"] });
    expect(cleanSpecs("pump", { pump_type: "Nuclear", mode: "Pulse", flow_lph: "" })).toEqual({ mode: "Pulse" });
    expect(cleanSpecs("light", { intensity_pct: -5, photoperiod_h: 30 })).toEqual({ intensity_pct: 0, photoperiod_h: 24 });
    expect(specsToJson("heater", {})).toBeNull();
    expect(JSON.parse(specsToJson("heater", { watts: 100, target_c: 25 })!)).toEqual({ watts: 100, target_c: 25 });
  });

  it("summarises the filled fields", () => {
    expect(specsSummary("filter", { flow_lph: 1200, media_types: ["Bio", "Mechanical"] })).toBe(
      "Flow rate 1200 flow · Media type Bio, Mechanical",
    );
    expect(specsSummary("filter", { flow_lph: 1200 }, (u) => (u === "flow" ? "L/h" : u))).toBe("Flow rate 1200 L/h");
  });
});

describe("trackers", () => {
  it("defaults to the type's intervals, never done", () => {
    expect(defaultTrackers("uv")).toEqual([
      { key: "sleeve_clean", interval_days: 90, weekday: null, last_done_iso: null },
      { key: "uv_bulb", interval_days: 365, weekday: null, last_done_iso: null },
    ]);
  });

  it("reads saved values on top of the defaults and drops junk", () => {
    const json = JSON.stringify([
      { key: "media_rinse", interval_days: 14, weekday: 6, last_done_iso: "2026-11-01" },
      { key: "nope", interval_days: 1 },
    ]);
    expect(parseTrackers("filter", json)).toEqual([
      { key: "media_rinse", interval_days: 14, weekday: 6, last_done_iso: "2026-11-01" },
    ]);
    expect(parseTrackers("filter", '[{"key":"media_rinse","interval_days":0,"weekday":9}]')).toEqual([
      { key: "media_rinse", interval_days: 30, weekday: null, last_done_iso: null },
    ]);
    expect(parseTrackers("filter", "{bad")).toEqual(defaultTrackers("filter"));
  });

  it("stamps one tracker done", () => {
    const t = markTrackerDone(defaultTrackers("rodi"), "cartridges", "2026-11-08");
    expect(t.map((x) => x.last_done_iso)).toEqual([null, "2026-11-08"]);
    expect(JSON.parse(trackersToJson(t))[1].last_done_iso).toBe("2026-11-08");
  });

  it("is due N days after the last done date, or after the start when never done", () => {
    const now = new Date(2026, 10, 8); // Sun 8 Nov 2026
    const never = trackerStatus("heater", defaultTrackers("heater")[0]!, "2026-10-01", now);
    expect(never).toMatchObject({ dueIso: "2026-12-30", overdue: false, label: "Calibration / sensor check" });
    const late = trackerStatus("heater", { key: "sensor_check", interval_days: 30, weekday: null, last_done_iso: "2026-10-01" }, "2026-01-01", now);
    expect(late).toMatchObject({ dueIso: "2026-10-31", daysToDue: -8, overdue: true });
  });

  it("runs on a week day when one is set", () => {
    const now = new Date(2026, 10, 8); // Sunday
    const t = { key: "media_rinse", interval_days: 30, weekday: 6, last_done_iso: "2026-11-07" }; // done Saturday
    expect(trackerStatus("filter", t, "2026-01-01", now)).toMatchObject({ dueIso: "2026-11-14", daysToDue: 6 });
    const fresh = { ...t, last_done_iso: null };
    expect(trackerStatus("filter", fresh, "2026-11-04", now).dueIso).toBe("2026-11-07"); // first Saturday from Wed
  });

  it("lists a row's trackers soonest first", () => {
    const row = {
      category: "uv",
      trackers_json: JSON.stringify([{ key: "uv_bulb", interval_days: 10, weekday: null, last_done_iso: "2026-11-01" }]),
      purchase_date_iso: "2026-11-01",
      created_at: "2026-11-01T10:00:00.000Z",
    };
    expect(rowTrackerStatuses(row, new Date(2026, 10, 8)).map((s) => s.key)).toEqual(["uv_bulb", "sleeve_clean"]);
  });
});

describe("places: aquarium, Storeroom, Pantry", () => {
  it("reads a row's place", () => {
    expect(placeOf({ tank_id: "t1", store: "pantry" })).toEqual({ kind: "tank", tankId: "t1" });
    expect(placeOf({ tank_id: null, store: "pantry" })).toEqual({ kind: "pantry" });
    expect(placeOf({ tank_id: null, store: null })).toEqual({ kind: "storeroom" });
  });
  it("writes the columns and round-trips select values", () => {
    expect(placeColumns({ kind: "tank", tankId: "t1" })).toEqual({ tank_id: "t1", store: null });
    expect(placeColumns({ kind: "pantry" })).toEqual({ tank_id: null, store: "pantry" });
    for (const p of [{ kind: "tank", tankId: "a:b" }, { kind: "storeroom" }, { kind: "pantry" }] as const) {
      expect(placeFromValue(placeValue(p))).toEqual(p);
    }
  });
});
