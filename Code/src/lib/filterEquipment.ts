import {
  FILTER_TYPE,
  FLOW_DERATE,
  defaultFiltrationConfig,
  type FiltrationConfig,
  type FilterType,
} from "./filtration";
import { parseSpecs, typeOf } from "./equipmentTypes";

export const FILTER_TYPE_OPTIONS = ["Sponge", "Internal", "Hang-on-back", "Canister", "Sump"] as const;

const TYPE_KEY: Record<string, FilterType> = {
  Sponge: "sponge",
  Internal: "internal",
  "Hang-on-back": "hob",
  Canister: "canister",
  Sump: "sump",
};

export const MATURE_DAYS = 42;

export interface FilterItem {
  category: string;
  specs_json: string | null;
  purchase_date_iso: string | null;
  age_months: number | null;
}

function ageDays(item: FilterItem, today: Date): number | null {
  if (item.purchase_date_iso) {
    const t = Date.parse(`${item.purchase_date_iso.slice(0, 10)}T00:00:00`);
    if (Number.isFinite(t)) return Math.floor((today.getTime() - t) / 86_400_000);
  }
  return item.age_months ? item.age_months * 30 : null;
}

export function filtrationFromEquipment(items: readonly FilterItem[], today: Date = new Date()): FiltrationConfig | null {
  const filters = items
    .filter((i) => typeOf(i.category).key === "filter")
    .map((i) => {
      const specs = parseSpecs(i.specs_json);
      return {
        type: TYPE_KEY[String(specs.filter_type ?? "")] ?? ("unknown" as FilterType),
        flow: Math.max(Number(specs.flow_lph) || 0, 0),
        bio: Array.isArray(specs.media_types) && specs.media_types.includes("Bio"),
        age: ageDays(i, today),
      };
    });
  if (filters.length === 0) return null;

  const cfg = defaultFiltrationConfig();
  const effective = filters.reduce((sum, f) => sum + f.flow * FLOW_DERATE[f.type], 0);
  if (effective > 0) {
    const biggest = filters.reduce((a, b) => (b.flow > a.flow ? b : a));
    cfg.simpleMode = false;
    cfg.filterType = biggest.type;
    cfg.ratedFlowLph = effective / FLOW_DERATE[biggest.type];
  } else {
    cfg.filterType = filters.reduce((a, b) => (FILTER_TYPE[b.type] > FILTER_TYPE[a.type] ? b : a)).type;
  }
  cfg.mediaLevel = filters.some((f) => f.bio) ? "someExtra" : "stock";
  const oldest = Math.max(...filters.map((f) => f.age ?? -1));
  cfg.maturity = oldest >= MATURE_DAYS ? "mature" : "newOrUnsure";
  return cfg;
}

export const LIVE_MULTIPLIER_HELP = `The Live multiplier is how much extra stock this aquarium's filtration lets it carry, compared with the water volume alone. ×1.00 is the tank on its own; ×1.20 means room for 20% more fish load before the Stock screen counts it as full.

It is worked out live from the Filter items in this aquarium's equipment:
• Flow: each filter's rated flow is cut to a real-world figure for its type (sponge 50%, internal and hang-on-back 55%, canister 65%, sump 70%, unknown 60%), added up and divided by the tank volume to give turnover per hour. Under 4× adds nothing, 4–6× gives ×1.08, 6–8× ×1.15, 8–10× ×1.20 and 10× or more ×1.22.
• No flow entered: the filter type alone counts (sponge ×0.98, internal ×1.00, hang-on-back ×1.03, canister ×1.10, sump ×1.15).
• Bio media in a filter adds 4%.
• A filter installed less than 6 weeks ago, or with no date, is still maturing (its bacteria colony is growing) and counts 10% less.

It never drops below ×1.00 and is capped by tank size: ×1.15 under 40 L, ×1.25 under 100 L, ×1.30 under 250 L, ×1.35 above. Stocking capacity is the tank's base capacity × this number. Better filtration buys some headroom; it does not replace water changes.`;
