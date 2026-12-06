import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { onDbChange } from "../lib/db";
import { useTankStock } from "./useTankStock";
import { plantStockRepo } from "../lib/repos/plantStock";
import { readingsRepo } from "../lib/repos/readings";
import { careRepo } from "../lib/repos/care";
import { localIsoDate } from "../lib/money";
import type { WaterReading } from "../lib/types";

export interface TankSummary {
  fishSpecies: number;
  fishTotal: number;
  juveniles: number;
  bioloadPct: number | null;
  plantSpecies: number;
  plantTotal: number;
  readingsCount: number;
  last: WaterReading | null;
  dueCount: number;
}

export function summarise(
  stock: { items: { stock: { qty: number }; isJuvenile: boolean }[]; ratio: number } | undefined,
  plants: { qty: number }[],
  readings: WaterReading[],
  care: { next_due: string }[],
  today: string,
): TankSummary {
  const items = stock?.items ?? [];

  const fishSpecies = items.length;
  const fishTotal = items.reduce((sum, it) => sum + it.stock.qty, 0);
  const juveniles = items.filter((it) => it.isJuvenile).length;
  const bioloadPct = stock ? Math.round(stock.ratio * 100) : null;

  const plantSpecies = plants.length;
  const plantTotal = plants.reduce((sum, p) => sum + p.qty, 0);

  const readingsCount = readings.length;
  const last = readings[0] ?? null;

  const dueCount = care.filter((c) => c.next_due && c.next_due.slice(0, 10) <= today).length;

  return {
    fishSpecies,
    fishTotal,
    juveniles,
    bioloadPct,
    plantSpecies,
    plantTotal,
    readingsCount,
    last,
    dueCount,
  };
}

export const useTankSummary = (tankId: string | null): TankSummary | null => {
  const id = tankId ?? "";
  const live = { enabled: !!tankId };
  const qc = useQueryClient();

  useEffect(() => {
    if (!tankId) return;
    return onDbChange(() => {
      for (const k of ["stock", "plant-stock", "readings", "care"]) {
        void qc.invalidateQueries({ queryKey: [k, tankId] });
      }
    });
  }, [qc, tankId]);

  const stock = useTankStock(id, live);
  const plants = useQuery({
    queryKey: ["plant-stock", tankId],
    queryFn: () => plantStockRepo.listByTank(id),
    ...live,
  });
  const readings = useQuery({
    queryKey: ["readings", tankId],
    queryFn: () => readingsRepo.listByTank(id),
    ...live,
  });
  const care = useQuery({
    queryKey: ["care", tankId],
    queryFn: () => careRepo.listByTank(id),
    ...live,
  });

  if (!tankId) return null;

  return summarise(stock.data, plants.data ?? [], readings.data ?? [], care.data ?? [], localIsoDate());
};
