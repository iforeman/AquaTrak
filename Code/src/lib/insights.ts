import {
  setContext,
  computeBottleneck,
  getSwimZoneBalance,
  getCleanupCrewScore,
  getCareEstimate,
  getTankInsights,
  type StockItem,
  type InsightsCtx,
  type Bottleneck,
  type ZoneBalance,
  type CleanupCrew,
  type TankInsight,
} from "./stockEngine";
import type { LoadedTank } from "./tankLoad";
import type { FishSpecies } from "./catalog";
import { RAG_GREEN, RAG_AMBER } from "./bioload";
import { freeAmmonia, nh3Level } from "./ammonia";
import type { WaterReading, CareTask, TankSupply } from "./types";
import { dueStatus, type EquipmentLike } from "./equipmentDue";
import { supplyStatus } from "./supplies";
import { localIsoDate } from './money';
import { keepingGuideHardness } from "./compatibility";
import { typeOf, parseSpecs } from "./equipmentTypes";
import { COPPER_TOXIC } from "./waterAlerts";

export interface TankInsightsInput {
  loaded: LoadedTank;
  readings: WaterReading[];
  careTasks: CareTask[];
  now: Date;
  equipment?: (EquipmentLike & { specs_json?: string | null })[];
  supplies?: TankSupply[];
  tank?: { setupDate?: string | null; lengthCm?: number | null };
}

export interface OpIssue {
  level: "warn" | "bad";
  text: string;
}

export interface TankInsights {
  bottleneck: Bottleneck;
  zoneBalance: ZoneBalance | null;
  cleanupCrew: CleanupCrew;
  careEstimate: ReturnType<typeof getCareEstimate>;
  engine: TankInsight[];
  ops: OpIssue[];
}

const DAY_MS = 86_400_000;

function dayMs(iso: string): number {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  return Date.UTC(y, m - 1, d);
}

export function tankInsights({ loaded, readings, careTasks, now, equipment, supplies, tank }: TankInsightsInput): TankInsights {
  const stock = loaded.stock as unknown as StockItem[];
  const today = localIsoDate(now); // "YYYY-MM-DD" of now, for "today" maths
  const nowMs = dayMs(today);

  setContext({ stock });
  const bottleneck = computeBottleneck({ litres: loaded.litres }, loaded.ratio, loaded.filtrationMultiplier);
  const zoneBalance = getSwimZoneBalance(stock);
  const cleanupCrew = getCleanupCrewScore(stock);
  const rawCare = getCareEstimate(
    stock,
    loaded.current,
    loaded.max,
    loaded.filtrationMultiplier,
    loaded.litres,
    loaded.plants,
  );
  const careEstimate = rawCare && { ...rawCare, explanation: rawCare.explanation.replace(/\s*<a\b[^>]*>.*?<\/a>/g, "") };

  const bioRag: "red" | "amber" | "green" =
    loaded.ratio > RAG_AMBER ? "red" : loaded.ratio > RAG_GREEN ? "amber" : "green";
  const ctx: InsightsCtx = { ratio: loaded.ratio, bioRag, plants: loaded.plants };
  const engine = getTankInsights(stock, ctx);

  const ops: OpIssue[] = [];

  const hasRecentReading = readings.some((r) => nowMs - dayMs(r.date_iso) <= 7 * DAY_MS);
  if (!hasRecentReading) {
    ops.push({ level: "warn", text: "No water test logged in the last 7 days — log a reading." });
  }

  const latest = readings.length
    ? readings.reduce((best, cur) => (cur.date_iso > best.date_iso ? cur : best))
    : null;
  if (latest && ((latest.ammonia ?? 0) > 0 || (latest.nitrite ?? 0) > 0)) {
    const found: string[] = [];
    let level: "warn" | "bad" = "bad";
    if ((latest.ammonia ?? 0) > 0) {
      const nh3 = freeAmmonia(latest.ammonia, latest.ph, latest.temperature);
      if (nh3 !== null) {
        found.push(`ammonia ${latest.ammonia} ppm (free NH3 ${nh3} ppm)`);
        const band = nh3Level(nh3);
        if ((latest.nitrite ?? 0) <= 0 && (band === "ok" || band === "alert")) level = "warn";
      } else {
        found.push(`ammonia ${latest.ammonia} ppm`);
      }
    }
    if ((latest.nitrite ?? 0) > 0) found.push(`nitrite ${latest.nitrite} ppm`);
    ops.push({ level, text: `Latest reading shows ${found.join(" + ")} — the tank may not be fully cycled; do a water change and retest.` });
  }

  const overdue = careTasks.filter((c) => c.next_due.length > 0 && c.next_due < today);
  if (overdue.length > 0) {
    ops.push({
      level: "warn",
      text: `Overdue care: ${overdue.length} task${overdue.length === 1 ? "" : "s"} (${overdue
        .map((c) => c.task)
        .join(", ")}).`,
    });
  }

  if (equipment) {
    for (const item of equipment) {
      const due = dueStatus(item, now);
      if (due.overdue) {
        ops.push({
          level: "warn",
          text: `${item.name || "Equipment"} needs servicing (due ${due.nextDue}).`,
        });
      }
    }
  }

  if (supplies) {
    for (const s of supplies) {
      if (supplyStatus(s, now) === "expired") {
        ops.push({
          level: "warn",
          text: `${s.product_name || "Supply"} has expired.`,
        });
      }
    }
  }

  ops.push(...stockChecks(loaded.stock.map((s) => s.fish), latest, tank, nowMs));
  ops.push(...kitChecks({
    fish: loaded.stock.map((s) => s.fish),
    litres: loaded.litres,
    ratio: loaded.ratio,
    equipment,
    latest,
    readings,
    purchases: (loaded.items ?? []).map((i) => i.stock.purchased_iso),
    nowMs,
  }));

  return { bottleneck, zoneBalance, cleanupCrew, careEstimate, engine, ops };
}

const SENSITIVE = new Set(["Advanced", "Intermediate/Advanced", "Expert"]);
const SENSITIVE_GENUS = /^(Caridina|Symphysodon|Otocinclus)\b(?! multidentata)/;
const OPEN_WATER = /^(mid|top)/i;
const list = (names: string[]) => [...new Set(names)].join(", ");

export function stockChecks(
  fish: FishSpecies[],
  latest: WaterReading | null,
  tank: TankInsightsInput["tank"],
  nowMs: number,
): OpIssue[] {
  const out: OpIssue[] = [];
  if (fish.length === 0) return out;

  if (tank?.setupDate && /^\d{4}-\d{2}-\d{2}/.test(tank.setupDate)) {
    const days = Math.floor((nowMs - dayMs(tank.setupDate)) / DAY_MS);
    const sensitive = fish.filter((f) => SENSITIVE.has(f.careLevel) || SENSITIVE_GENUS.test(f.scientificName ?? "")).map((f) => f.name);
    if (days >= 0 && days < 90 && sensitive.length) {
      out.push({ level: "warn", text: `The tank was set up ${days} day${days === 1 ? "" : "s"} ago. ${list(sensitive)} do best in a tank that has run for at least 3 months.` });
    }
  }

  const len = tank?.lengthCm ?? 0;
  if (len > 0) {
    const short = fish.filter((f) => f.maxSizeCm && len < f.maxSizeCm * (f.isShoaling && OPEN_WATER.test(f.swimZone) ? 6 : 4));
    if (short.length) {
      out.push({ level: "warn", text: `At ${len} cm long the tank is too short for ${list(short.map((f) => `${f.name} (${f.maxSizeCm} cm adult)`))}.` });
    }
  }

  if (latest) {
    const params: [string, number | null, string, (f: FishSpecies) => [number | null | undefined, number | null | undefined]][] = [
      ["Temperature", latest.temperature, " °C", (f) => [f.tempMinC ?? f.tempMin, f.tempMaxC ?? f.tempMax]],
      ["pH", latest.ph, "", (f) => [f.phMin, f.phMax]],
      ["GH", latest.gh, " dGH", (f) => keepingGuideHardness(f.name, "gh") ?? [f.ghMin, f.ghMax]],
      ["KH", latest.kh, " dKH", (f) => keepingGuideHardness(f.name, "kh") ?? [f.khMin, f.khMax]],
    ];
    for (const [label, v, unit, range] of params) {
      if (v == null) continue;
      const off = fish.flatMap((f) => {
        const [lo, hi] = range(f);
        return lo != null && hi != null && (v < lo || v > hi) ? [`${f.name} (${lo}–${hi}${unit})`] : [];
      });
      if (off.length) out.push({ level: "warn", text: `${label} ${v}${unit} in the latest reading is outside the range for ${list(off)}.` });
    }
  }
  return out;
}

const INVERT = /^(invert-|crab$)/;
const MAX_LIGHT_HOURS = 10;

export function kitChecks({ fish, litres, ratio, equipment, latest, readings, purchases, nowMs }: {
  fish: FishSpecies[];
  litres: number;
  ratio: number;
  equipment?: TankInsightsInput["equipment"];
  latest: WaterReading | null;
  readings: WaterReading[];
  purchases: (string | null | undefined)[];
  nowMs: number;
}): OpIssue[] {
  const out: OpIssue[] = [];
  const kit = (equipment ?? []).map((e) => ({ name: e.name, key: typeOf(e.category).key, specs: parseSpecs(e.specs_json) }));
  const filters = kit.filter((k) => k.key === "filter");

  if (equipment && fish.length) {
    const temp = latest?.temperature;
    const hot = temp != null && temp >= 28;
    const aerated = kit.some((k) => k.key === "air") || filters.some((k) => k.specs.filter_type === "Sponge");
    if ((hot || ratio > RAG_GREEN) && !aerated) {
      const why = hot ? `At ${temp} °C the water holds less oxygen` : "A heavily stocked tank uses a lot of oxygen";
      out.push({ level: "warn", text: `${why}, and there's no air pump or sponge filter. An air stone keeps oxygen up, most of all overnight.` });
    }

    const flow = filters.reduce((sum, k) => sum + Math.max(Number(k.specs.flow_lph) || 0, 0), 0);
    if (flow > 0 && litres > 0 && flow < 4 * litres) {
      out.push({ level: "warn", text: `The filters are rated at ${Math.round(flow)} L/h, ${(flow / litres).toFixed(1)}× the tank volume an hour. Aim for 4–6× (${4 * litres}–${6 * litres} L/h).` });
    }
  }

  const inverts = fish.filter((f) => INVERT.test(f.group ?? "")).map((f) => f.name);
  if (latest?.copper != null && latest.copper > COPPER_TOXIC && inverts.length) {
    out.push({ level: "bad", text: `Copper ${latest.copper} ppm in the latest reading will harm ${list(inverts)}. Change water and check medications and old pipes.` });
  }

  const lastBuy = purchases.filter((p): p is string => !!p && /^\d{4}-\d{2}-\d{2}/.test(p)).sort().pop();
  if (lastBuy) {
    const days = Math.floor((nowMs - dayMs(lastBuy)) / DAY_MS);
    if (days >= 0 && days < 21) {
      const tested = readings.some((r) => r.date_iso.slice(0, 10) >= lastBuy.slice(0, 10));
      out.push({ level: "warn", text: `Fish were added ${days} day${days === 1 ? "" : "s"} ago. Wait 2–3 weeks before adding more so the filter can catch up${tested ? "." : ", and test ammonia and nitrite — there's no reading since."}` });
    }
  }

  for (const k of kit) {
    const h = Number(k.specs.photoperiod_h);
    if (k.key === "light" && h > MAX_LIGHT_HOURS) {
      out.push({ level: "warn", text: `${k.name || "The light"} runs ${h} hours a day. 6–10 hours suits most tanks; longer feeds algae.` });
    }
  }
  return out;
}

export default tankInsights;
