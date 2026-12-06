import type { TankLedgerEvent } from "./types";

export interface LogKind {
  kind: string;
  label: string;
}

export interface LogGroup {
  label: string;
  kinds: LogKind[];
}

export const LOG_GROUPS: { label: string; kinds: { kind: string; label: string }[] }[] = [
  {
    label: "Fish",
    kinds: [
      { kind: "fish_birth", label: "Birth" },
      { kind: "fish_death", label: "Death" },
      { kind: "fish_breeding", label: "Breeding" },
      { kind: "fish_purchase", label: "Purchase" },
      { kind: "fish_sale", label: "Sale" },
      { kind: "fish_care", label: "Care" },
    ],
  },
  {
    label: "Plants",
    kinds: [
      { kind: "plant_multiplied", label: "Multiplication" },
      { kind: "plant_purchase", label: "Purchase" },
      { kind: "plant_removal", label: "Removal" },
      { kind: "plant_sale", label: "Sale" },
    ],
  },
  {
    label: "Invertebrates",
    kinds: [
      { kind: "invert_birth", label: "Birth" },
      { kind: "invert_purchase", label: "Purchase" },
      { kind: "invert_death", label: "Death" },
      { kind: "invert_sale", label: "Sale" },
    ],
  },
  {
    label: "Other",
    kinds: [
      { kind: "water_test", label: "Water tests" },
      { kind: "expense", label: "Expense" },
      { kind: "income", label: "Income" },
      { kind: "task", label: "Task / Maintenance" },
    ],
  },
  {
    label: "Maintenance",
    kinds: [
      { kind: "water_change", label: "Water change" },
      { kind: "fert_dose", label: "Fertiliser dose" },
      { kind: "filter_clean", label: "Filter clean" },
      { kind: "gravel_clean", label: "Gravel clean" },
      { kind: "note", label: "Note" },
    ],
  },
];

export const ALL_KINDS: string[] = LOG_GROUPS.flatMap((g) =>
  g.kinds.map((k) => k.kind),
);

const ALL_KIND_SET = new Set(ALL_KINDS);

function logKindFromPayload(payload: string | null | undefined): string | null {
  if (!payload) return null;
  try {
    const log_kind = JSON.parse(payload)?.log_kind;
    return typeof log_kind === "string" ? log_kind : null;
  } catch {
    return null;
  }
}

export function kindOf(
  e: Pick<TankLedgerEvent, "event_type" | "subtitle"> & { payload_json?: string | null },
  isInvert: boolean,
): string | null {
  const { event_type, subtitle, payload_json } = e;
  if (ALL_KIND_SET.has(event_type)) return event_type;

  const prefix = isInvert ? "invert" : "fish";
  switch (event_type) {
    case "stock_added":
      return `${prefix}_purchase`;
    case "stock_removed": {
      const s = subtitle ?? "";
      if (/sold|rehomed/i.test(s)) return `${prefix}_sale`;
      if (/deceased/i.test(s)) return `${prefix}_death`;
      return null;
    }
    case "care_done":
      return logKindFromPayload(payload_json) ?? "task";
    case "equipment_serviced":
    case "equipment_removed":
      return "task";
    default:
      return null;
  }
}

export function qtyOf(title: string): number {
  const m = title.match(/(\d+)\s*\u00d7/);
  if (!m) return 1;
  const n = parseInt(m[1] ?? "", 10);
  return Number.isFinite(n) ? n : 1;
}

export function filterEvents<T extends { kind: string | null }>(
  rows: T[],
  shown: Set<string>,
): T[] {
  return rows.filter((r) => r.kind !== null && shown.has(r.kind));
}
