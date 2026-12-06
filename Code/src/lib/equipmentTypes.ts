import { addDays, diffDays, parseIsoDate, localIsoDate } from "./money";

export type EquipmentGroup = "core" | "hightech" | "general";

export type FieldUnit = "flow" | "volume" | "temp" | string;

export interface SpecField {
  key: string;
  label: string;
  kind: "number" | "select" | "multi" | "text";
  unit?: FieldUnit;
  options?: readonly string[];
  min?: number;
  max?: number;
}

export interface TrackerDef {
  key: string;
  label: string;
  kind: "maintenance" | "replacement";
  defaultDays: number;
  allowWeekday?: boolean;
}

export interface EquipmentType {
  key: string;
  label: string;
  group: EquipmentGroup;
  fields: readonly SpecField[];
  trackers: readonly TrackerDef[];
}

const num = (key: string, label: string, unit?: FieldUnit, min = 0, max?: number): SpecField => ({
  key, label, kind: "number", unit, min, max,
});
const sel = (key: string, label: string, options: readonly string[]): SpecField => ({ key, label, kind: "select", options });
const maint = (key: string, label: string, defaultDays: number, allowWeekday = false): TrackerDef => ({
  key, label, kind: "maintenance", defaultDays, allowWeekday,
});
const repl = (key: string, label: string, defaultDays: number): TrackerDef => ({ key, label, kind: "replacement", defaultDays });

export const EQUIPMENT_TYPES: readonly EquipmentType[] = [
  {
    key: "filter", label: "Filters", group: "core",
    fields: [sel("filter_type", "Filter type", ["Sponge", "Internal", "Hang-on-back", "Canister", "Sump"]),
      num("flow_lph", "Flow rate", "flow"), num("media_volume_l", "Media volume", "volume"),
      { key: "media_types", label: "Media type", kind: "multi", options: ["Chemical", "Bio", "Mechanical"] }],
    trackers: [maint("media_rinse", "Media rinse / replacement", 30, true)],
  },
  {
    key: "light", label: "Lights", group: "core",
    fields: [num("watts", "Wattage", "W"),
      { key: "channels", label: "Channels", kind: "multi", options: ["RGB", "UV", "White"] },
      num("intensity_pct", "White intensity", "%", 0, 100), num("photoperiod_h", "Photoperiod duration", "h", 0, 24)],
    trackers: [maint("fixture_clean", "Diode / fixture clean", 90)],
  },
  {
    key: "heater", label: "Heaters", group: "core",
    fields: [num("watts", "Power rating", "W"), num("target_c", "Temperature target", "temp", -10, 60)],
    trackers: [maint("sensor_check", "Calibration / sensor check", 90)],
  },
  {
    key: "pump", label: "Pumps (Return/Wave)", group: "core",
    fields: [num("flow_lph", "Flow rate", "flow"), sel("pump_type", "Pump type", ["Submersible", "Inline"]),
      sel("mode", "Mode", ["Pulse", "Constant", "Reef"])],
    trackers: [maint("impeller_clean", "Impeller blockage clean", 90)],
  },
  {
    key: "doser", label: "Auto-Dosing Systems", group: "core",
    fields: [num("heads", "Pump count (heads)", "heads", 1, 4), num("dose_ml_day", "Dosing volume", "mL/day"),
      { key: "chemicals", label: "Chemical type", kind: "multi", options: ["Macros", "Micros", "Iron"] }],
    trackers: [maint("reservoir_refill", "Liquid reservoir refill", 30)],
  },
  {
    key: "rodi", label: "RO/DI Water Filtration Unit", group: "hightech",
    fields: [num("output_l_day", "Output rating", "L/day"), num("tds_in_ppm", "Input TDS", "ppm"),
      num("tds_out_ppm", "Output TDS", "ppm"), num("stages", "Stage count", "stages", 3, 6)],
    trackers: [maint("membrane_flush", "Membrane flush", 30),
      repl("cartridges", "Sediment, carbon & DI resin cartridges", 180)],
  },
  {
    key: "skimmer", label: "Surface Skimmer", group: "hightech",
    fields: [num("flow_lph", "Flow rate", "flow"), sel("skimmer_type", "Type", ["Standalone motorized", "Lily pipe inflow"]),
      num("watts", "Power / consumption", "W")],
    trackers: [maint("basket_rinse", "Intake basket & sponge rinse", 14),
      repl("impeller_float", "Impeller / float assembly", 365)],
  },
  {
    key: "cooling", label: "Cooling Fan / Chiller", group: "hightech",
    fields: [num("max_temp_c", "Target max temp", "temp", -10, 60), num("capacity_l", "Cooling capacity (litres)", "volume"),
      num("capacity_btu", "Cooling capacity (BTU)", "BTU"), num("watts", "Power / consumption", "W")],
    trackers: [maint("dust_clean", "Fan blade / condenser dust clean", 60),
      repl("probe_fan", "Temp probe / fan unit", 730)],
  },
  {
    key: "controller", label: "Controllers & Monitors", group: "hightech",
    fields: [{ key: "metrics", label: "Monitored metric", kind: "multi", options: ["pH", "Temp", "ORP"] },
      num("low_cutoff", "Low cutoff threshold"), num("high_cutoff", "High cutoff threshold"),
      num("outlets", "Connected outlet count", "outlets", 0, 16)],
    trackers: [maint("probe_calibration", "pH / temp probe calibration", 30),
      repl("ph_probe", "pH glass electrode probe", 365)],
  },
  {
    key: "uv", label: "UV Sterilizer", group: "hightech",
    fields: [num("lamp_watts", "Lamp wattage", "W"), num("flow_lph", "Recommended flow rate", "flow"),
      sel("mounting", "Mounting", ["Inline", "Submersible"])],
    trackers: [maint("sleeve_clean", "Quartz sleeve descale & clean", 90),
      repl("uv_bulb", "UV-C bulb replacement", 365)],
  },
  {
    key: "ato", label: "Auto Top-Off (ATO)", group: "hightech",
    fields: [sel("sensor_type", "Sensor type", ["Optical", "Float", "Pressure"]), num("reservoir_l", "Reservoir volume", "volume"),
      num("head_m", "Pump head height", "m")],
    trackers: [maint("sensor_wipe", "Optical sensor wipe & reservoir refill", 14),
      repl("feed_pump", "Feed pump / tubing", 365)],
  },
  { key: "air", label: "Air / bubbles", group: "general", fields: [num("watts", "Power", "W")],
    trackers: [repl("air_stone", "Air stone", 180)] },
  { key: "other", label: "Other", group: "general", fields: [], trackers: [maint("service", "Service", 180)] },
];

export const PICKER_TYPES = EQUIPMENT_TYPES.filter((t) => t.group !== "general");

const ALIASES: Record<string, string> = {
  media: "filter", filtration: "filter", dose: "doser", dosing: "doser", lights: "light", heaters: "heater",
  pumps: "pump", "return pump": "pump", wavemaker: "pump", ro: "rodi", "ro/di": "rodi", chiller: "cooling",
  fan: "cooling", ph: "controller", "uv sterilizer": "uv",
};

export function typeOf(category: string | null | undefined): EquipmentType {
  const c = (category ?? "").trim().toLowerCase();
  const key = EQUIPMENT_TYPES.some((t) => t.key === c) ? c : ALIASES[c] ?? "other";
  return EQUIPMENT_TYPES.find((t) => t.key === key)!;
}

export type Specs = Record<string, number | string | string[] | null>;

export function parseSpecs(json: string | null | undefined): Specs {
  if (!json) return {};
  try {
    const v = JSON.parse(json);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Specs) : {};
  } catch {
    return {};
  }
}

export function cleanSpecs(category: string, specs: Specs): Specs {
  const out: Specs = {};
  for (const f of typeOf(category).fields) {
    const v = specs[f.key];
    if (v == null || v === "" || (Array.isArray(v) && v.length === 0)) continue;
    if (f.kind === "number") {
      const n = Number(v);
      if (!Number.isFinite(n)) continue;
      out[f.key] = Math.min(Math.max(n, f.min ?? -Infinity), f.max ?? Infinity);
    } else if (f.kind === "multi") {
      const list = (Array.isArray(v) ? v : [String(v)]).filter((x) => f.options?.includes(x));
      if (list.length) out[f.key] = list;
    } else if (f.kind === "select") {
      if (f.options?.includes(String(v))) out[f.key] = String(v);
    } else {
      out[f.key] = String(v);
    }
  }
  return out;
}

export function specsToJson(category: string, specs: Specs): string | null {
  const clean = cleanSpecs(category, specs);
  return Object.keys(clean).length ? JSON.stringify(clean) : null;
}

export interface Tracker {
  key: string;
  interval_days: number;
  weekday: number | null;
  last_done_iso: string | null;
}

export function defaultTrackers(category: string): Tracker[] {
  return typeOf(category).trackers.map((t) => ({ key: t.key, interval_days: t.defaultDays, weekday: null, last_done_iso: null }));
}

export function parseTrackers(category: string, json: string | null | undefined): Tracker[] {
  let saved: Partial<Tracker>[] = [];
  try {
    const v = json ? JSON.parse(json) : [];
    if (Array.isArray(v)) saved = v;
  } catch {
  }
  return defaultTrackers(category).map((d) => {
    const s = saved.find((x) => x && x.key === d.key);
    if (!s) return d;
    const days = Number(s.interval_days);
    const wd = s.weekday == null ? null : Number(s.weekday);
    return {
      key: d.key,
      interval_days: Number.isFinite(days) && days >= 1 ? Math.round(days) : d.interval_days,
      weekday: wd != null && Number.isInteger(wd) && wd >= 0 && wd <= 6 ? wd : null,
      last_done_iso: typeof s.last_done_iso === "string" ? s.last_done_iso : null,
    };
  });
}

export function trackersToJson(trackers: Tracker[]): string {
  return JSON.stringify(trackers);
}

export function markTrackerDone(trackers: Tracker[], key: string, iso: string = localIsoDate()): Tracker[] {
  return trackers.map((t) => (t.key === key ? { ...t, last_done_iso: iso } : t));
}

export interface TrackerStatus {
  key: string;
  label: string;
  kind: "maintenance" | "replacement";
  dueIso: string;
  daysToDue: number;
  overdue: boolean;
}



export function trackerStatus(category: string, t: Tracker, startIso: string, now: Date = new Date()): TrackerStatus {
  const def = typeOf(category).trackers.find((d) => d.key === t.key);
  const from = parseIsoDate((t.last_done_iso ?? startIso).slice(0, 10));
  let dueIso: string;
  if (t.weekday != null) {
    const ahead = (t.weekday - from.getUTCDay() + 7) % 7;
    dueIso = addDays(from, ahead === 0 && t.last_done_iso ? 7 : ahead);
  } else {
    dueIso = addDays(from, t.interval_days);
  }
  const daysToDue = diffDays(localIsoDate(now), dueIso);
  return {
    key: t.key,
    label: def?.label ?? t.key,
    kind: def?.kind ?? "maintenance",
    dueIso,
    daysToDue,
    overdue: daysToDue < 0,
  };
}

export function rowTrackerStatuses(
  row: { category: string; trackers_json?: string | null; purchase_date_iso: string | null; created_at: string },
  now: Date = new Date(),
): TrackerStatus[] {
  const start = row.purchase_date_iso || row.created_at;
  return parseTrackers(row.category, row.trackers_json)
    .map((t) => trackerStatus(row.category, t, start, now))
    .sort((a, b) => a.daysToDue - b.daysToDue);
}

export function specsSummary(category: string, specs: Specs, unitLabel: (u: FieldUnit) => string = (u) => u): string {
  return typeOf(category)
    .fields.filter((f) => specs[f.key] != null)
    .map((f) => {
      const v = specs[f.key];
      const text = Array.isArray(v) ? v.join(", ") : String(v);
      return f.kind === "number" && f.unit ? `${f.label} ${text} ${unitLabel(f.unit)}` : `${f.label} ${text}`;
    })
    .join(" · ");
}

export type EquipmentPlace = { kind: "tank"; tankId: string } | { kind: "storeroom" } | { kind: "pantry" };

export function placeOf(row: { tank_id: string | null; store?: string | null }): EquipmentPlace {
  if (row.tank_id) return { kind: "tank", tankId: row.tank_id };
  return row.store === "pantry" ? { kind: "pantry" } : { kind: "storeroom" };
}

export function placeColumns(place: EquipmentPlace): { tank_id: string | null; store: string | null } {
  if (place.kind === "tank") return { tank_id: place.tankId, store: null };
  return { tank_id: null, store: place.kind };
}

export function placeValue(place: EquipmentPlace): string {
  return place.kind === "tank" ? `tank:${place.tankId}` : place.kind;
}
export function placeFromValue(value: string): EquipmentPlace {
  if (value.startsWith("tank:")) return { kind: "tank", tankId: value.slice(5) };
  return value === "pantry" ? { kind: "pantry" } : { kind: "storeroom" };
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
