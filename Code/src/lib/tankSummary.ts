import { tankInsights } from "./insights";
import { localIsoDate } from "./money";
import type { LoadedTank } from "./tankLoad";
import type { CareTask, Tank, TankEquipment, WaterReading } from "./types";

export interface TankSummary {
  id: string;
  name: string;
  litres: number | null;
  type: string | null;
  ratio: number;
  temperature: number | null;
  ph: number | null;
  act: number;
  check: number;
  info: number;
  alerts: { rag: "bad" | "warn" | "info"; text: string }[];
  next: { task: string; due: string } | null;
  fish: number;
  species: number;
  dueNow: number;
  dueDates: string[];
}

interface SummariseInput {
  tank: Tank;
  loaded: LoadedTank;
  readings: WaterReading[];
  careTasks: CareTask[];
  equipment: TankEquipment[];
  now: Date;
}

export function summariseTank({ tank, loaded, readings, careTasks, equipment, now }: SummariseInput): TankSummary {
  const latest = [...readings].sort((a, b) => b.date_iso.localeCompare(a.date_iso))[0];
  const insights = tankInsights({
    loaded,
    readings,
    careTasks,
    equipment: equipment as Parameters<typeof tankInsights>[0]["equipment"],
    supplies: [],
    now,
  });
  const alerts: (TankSummary["alerts"][number] & { priority: number })[] = [
    ...insights.engine.map((e) => ({ priority: e.priority, rag: "info" as const, text: e.text })),
    ...insights.ops.map((o) => ({ priority: o.level === "bad" ? 100 : 50, rag: o.level, text: o.text })),
  ].sort((a, b) => b.priority - a.priority);

  const today = localIsoDate(now);
  const dated = careTasks.filter((c) => c.next_due);
  const first = [...dated].sort((a, b) => a.next_due.localeCompare(b.next_due))[0];

  return {
    id: tank.id,
    name: tank.name,
    litres: tank.vol_total_litres,
    type: tank.tank_type,
    ratio: loaded.ratio,
    temperature: latest?.temperature ?? null,
    ph: latest?.ph ?? null,
    act: alerts.filter((a) => a.rag === "bad").length,
    check: alerts.filter((a) => a.rag === "warn").length,
    info: alerts.filter((a) => a.rag === "info").length,
    alerts: alerts.map(({ rag, text }) => ({ rag, text })),
    next: first ? { task: first.task, due: first.next_due } : null,
    fish: loaded.stock.reduce((sum, s) => sum + s.qty, 0),
    species: loaded.stock.length,
    dueNow: dated.filter((c) => c.next_due.slice(0, 10) <= today).length,
    dueDates: dated.map((c) => c.next_due.slice(0, 10)),
  };
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function weekCounts(dueDates: string[], now: Date): { day: string; date: string; n: number }[] {
  const today = localIsoDate(now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const date = localIsoDate(d);
    const n = dueDates.filter((x) => (i === 0 ? x <= today : x === date)).length;
    return { day: DAY_NAMES[d.getDay()] ?? "", date, n };
  });
}

export function totals(list: TankSummary[]) {
  return list.reduce(
    (t, s) => ({
      tanks: t.tanks + 1,
      litres: t.litres + (s.litres ?? 0),
      fish: t.fish + s.fish,
      species: t.species + s.species,
      dueNow: t.dueNow + s.dueNow,
      act: t.act + s.act,
      check: t.check + s.check,
      info: t.info + s.info,
    }),
    { tanks: 0, litres: 0, fish: 0, species: 0, dueNow: 0, act: 0, check: 0, info: 0 },
  );
}
