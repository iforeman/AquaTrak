import {
  addDays,
  diffDays,
  formatDate,
  parseIsoDate,
  localIsoDate,
} from "./money";

export interface EquipmentLike {
  category: string;
  name: string;
  last_serviced_iso: string | null;
  purchase_date_iso: string | null;
  created_at: string;
}

export type EquipmentServiceKind =
  | "filter"
  | "media"
  | "pump"
  | "heater"
  | "light"
  | "other";

export const DEFAULT_SERVICE_DAYS: Record<EquipmentServiceKind, number> = {
  filter: 30,
  media: 90,
  pump: 180,
  heater: 730,
  light: 1095,
  other: 180,
};

const KIND_LABELS: Record<EquipmentServiceKind, string> = {
  filter: "Filter",
  media: "Filter media",
  pump: "Pump / impeller",
  heater: "Heater",
  light: "Light",
  other: "Equipment",
};

export function serviceBucket(item: EquipmentLike): EquipmentServiceKind {
  const cat = item.category.trim().toLowerCase();
  if (cat in DEFAULT_SERVICE_DAYS && cat !== "other") return cat as EquipmentServiceKind;
  const hay = `${item.category}\n${item.name}`.toLowerCase();
  if (hay.includes("light") || hay.includes("lamp")) return "light";
  if (hay.includes("heater") || hay.includes("thermostat") || /thermo(?!meter)/.test(hay))
    return "heater";
  if (hay.includes("pump") || hay.includes("impeller") || hay.includes("sump"))
    return "pump";
  if (hay.includes("media") || hay.includes("cotton") || hay.includes("bio"))
    return "media";
  if (hay.includes("filter") || hay.includes("canister") || hay.includes("hang"))
    return "filter";
  return "other";
}

export interface DueStatus {
  kind: EquipmentServiceKind;
  intervalDays: number;
  lastService: Date;
  nextDue: string; // YYYY-MM-DD of the next service
  daysToDue: number; // whole days from now; negative when overdue
  overdue: boolean; // daysToDue < 0
  label: string; // e.g. "Filter — 30 days"
  detail: string; // e.g. "Serviced 2026-05-01, due 2026-05-31"
}

export function dueStatus(item: EquipmentLike, now: Date): DueStatus {
  const kind = serviceBucket(item);
  const intervalDays = DEFAULT_SERVICE_DAYS[kind];

  const lastService =
    (item.last_serviced_iso ? parseIsoDate(item.last_serviced_iso) : null) ??
    (item.purchase_date_iso ? parseIsoDate(item.purchase_date_iso) : null) ??
    parseIsoDate(item.created_at);

  const nextDue = addDays(lastService, intervalDays);
  const daysToDue = diffDays(localIsoDate(now), nextDue);
  const overdue = daysToDue < 0;

  const source = item.last_serviced_iso
    ? "Serviced "
    : item.purchase_date_iso
      ? "Bought "
      : "Added ";
  const detail = `${source}${formatDate(lastService)} — due ${formatDate(nextDue)}`;

  return {
    kind,
    intervalDays,
    lastService,
    nextDue,
    daysToDue,
    overdue,
    label: `${KIND_LABELS[kind]} — ${intervalDays} days`,
    detail,
  };
}
