import type { WaterReading } from "./types";
import { formatDate } from "./money";
import { freeAmmonia, nh3Level, NH3_LABEL } from "./ammonia";
import { waterAlerts } from "./waterAlerts";

export interface ReportInput {
  tank: {
    name: string;
    type?: string;
    setupDate?: string;
    litres?: number;
    dims?: string;
    notes?: string;
  };
  fish: {
    name: string;
    qty: number;
    male?: number;
    female?: number;
    phMin?: number;
    phMax?: number;
    tempMinC?: number;
    tempMaxC?: number;
  }[];
  plants: { name: string; qty: number }[];
  latest: WaterReading | null;
  equipment: {
    name: string;
    watts?: number;
    hours?: number;
    qty?: number;
  }[];
  kwhPrice: number;
  spend?: { label: string; total: number }[];
  plans?: { recipe: string; every: number }[];
}

export interface ReportSection {
  title: string;
  rows: [string, string][];
  notes?: string[];
}

const fmt = (n: number) => String(Number(n.toFixed(4)));
const money = (n: number) => String(Number(n.toFixed(2)));

type ReadingParam =
  | "ammonia" | "nitrite" | "nitrate" | "phosphate" | "iron" | "calcium"
  | "magnesium" | "copper" | "oxygen" | "salinity" | "conductivity"
  | "gh" | "kh" | "temperature" | "ph";

const READING_FIELDS: { key: ReadingParam; label: string; unit: string | null }[] = [
  { key: "ammonia", label: "Ammonia", unit: "ppm" },
  { key: "nitrite", label: "Nitrite", unit: "ppm" },
  { key: "nitrate", label: "Nitrate", unit: "ppm" },
  { key: "phosphate", label: "Phosphate", unit: "ppm" },
  { key: "iron", label: "Iron", unit: "ppm" },
  { key: "calcium", label: "Calcium", unit: "ppm" },
  { key: "magnesium", label: "Magnesium", unit: "ppm" },
  { key: "copper", label: "Copper", unit: "ppm" },
  { key: "oxygen", label: "Oxygen", unit: "mg/l" },
  { key: "salinity", label: "Salinity", unit: "ppt" },
  { key: "conductivity", label: "Conductivity", unit: "µS/cm" },
  { key: "gh", label: "GH", unit: "°dH" },
  { key: "kh", label: "KH", unit: "°dH" },
  { key: "temperature", label: "Temperature", unit: "°C" },
  { key: "ph", label: "pH", unit: null },
];

function aquariumSection(tank: ReportInput["tank"]): ReportSection {
  const rows: [string, string][] = [];
  if (tank.name) rows.push(["Name", tank.name]);
  if (tank.type) rows.push(["Type", tank.type]);
  if (tank.setupDate) rows.push(["Set up", formatDate(tank.setupDate)]);
  if (tank.litres != null) rows.push(["Volume", `${fmt(tank.litres)} L`]);
  if (tank.dims) rows.push(["Size", tank.dims]);
  if (tank.notes) rows.push(["Notes", tank.notes]);
  return { title: "Aquarium", rows };
}

function animalSection(fish: ReportInput["fish"]): ReportSection {
  const rows: [string, string][] = [];
  for (const f of fish) {
    let value =
      f.male != null || f.female != null
        ? `${f.qty} (♂ ${f.male ?? 0} · ♀ ${f.female ?? 0})`
        : `${f.qty}`;
    if (f.phMin != null && f.phMax != null) value += ` · pH ${f.phMin}-${f.phMax}`;
    if (f.tempMinC != null && f.tempMaxC != null)
      value += ` · ${f.tempMinC}-${f.tempMaxC} °C`;
    rows.push([f.name, value]);
  }
  return { title: "Fish and invertebrates", rows };
}

function plantSection(plants: ReportInput["plants"]): ReportSection {
  return {
    title: "Plants",
    rows: plants.map((p) => [p.name, `${p.qty}`] as [string, string]),
  };
}

function waterTestSection(latest: WaterReading | null): ReportSection | null {
  if (latest == null) return null;
  const rows: [string, string][] = [];
  for (const field of READING_FIELDS) {
    const v = latest[field.key];
    if (v != null) rows.push([field.label, field.unit ? `${fmt(v)} ${field.unit}` : `${fmt(v)}`]);
  }
  const nh3 = freeAmmonia(latest.ammonia, latest.ph, latest.temperature);
  if (nh3 != null) rows.push(["Free ammonia", `${nh3} ppm · ${NH3_LABEL[nh3Level(nh3)]}`]);
  const notes = waterAlerts(latest).map((a) => a.text);
  return { title: "Latest water test", rows, notes: notes.length ? notes : undefined };
}

function equipmentSection(
  equipment: ReportInput["equipment"],
  kwhPrice: number,
): ReportSection | null {
  if (equipment.length === 0) return null;
  const rows: [string, string][] = [];
  let kwhSum = 0;
  for (const e of equipment) {
    const qty = e.qty ?? 1;
    if (e.watts != null && e.hours != null) {
      rows.push([e.name, `${e.watts} W × ${e.hours} h × ${qty}`]);
      kwhSum += e.watts * e.hours * qty;
    } else {
      const parts = [
        e.watts != null ? `${e.watts} W` : null,
        e.hours != null ? `${e.hours} h` : null,
        e.qty != null ? `× ${e.qty}` : null,
      ].filter((p): p is string => p != null);
      rows.push([e.name, parts.length ? parts.join(" ") : "—"]);
    }
  }
  const kwh = Number((kwhSum * 365) / 1000);
  rows.push(["Power a year", `${fmt(kwh)} kWh · ${money(kwh * kwhPrice)}`]);
  return { title: "Equipment and power", rows };
}

export function buildReport(
  input: ReportInput,
  opts: { includeCosts: boolean; includeFertiliser: boolean },
): ReportSection[] {
  const sections: ReportSection[] = [
    aquariumSection(input.tank),
    animalSection(input.fish),
    plantSection(input.plants),
  ];

  const water = waterTestSection(input.latest);
  if (water != null) sections.push(water);

  const power = equipmentSection(input.equipment, input.kwhPrice);
  if (power != null) sections.push(power);

  if (opts.includeCosts && input.spend && input.spend.length > 0) {
    sections.push({
      title: "Costs",
      rows: input.spend.map((s) => [s.label, money(s.total)] as [string, string]),
    });
  }

  if (opts.includeFertiliser && input.plans && input.plans.length > 0) {
    sections.push({
      title: "Fertiliser plans",
      rows: input.plans.map((p) => [p.recipe, `every ${p.every} days`]),
    });
  }

  return sections.filter(
    (s) => s.rows.length > 0 || (s.notes != null && s.notes.length > 0),
  );
}
