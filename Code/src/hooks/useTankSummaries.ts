import { useQueries } from "@tanstack/react-query";
import { loadTankLoad } from "../lib/tankLoad";
import { readingsRepo } from "../lib/repos/readings";
import { careRepo } from "../lib/repos/care";
import { equipmentRepo } from "../lib/repos/equipment";
import { summariseTank, type TankSummary } from "../lib/tankSummary";
import type { Tank } from "../lib/types";

export function useTankSummaries(tanks: Tank[]): { summaries: TankSummary[]; isLoading: boolean } {
  const results = useQueries({
    queries: tanks.map((tank) => ({
      queryKey: ["tank-summary", tank.id],
      queryFn: async (): Promise<TankSummary> => {
        const [loaded, readings, careTasks, equipment] = await Promise.all([
          loadTankLoad(tank.id),
          readingsRepo.listByTank(tank.id),
          careRepo.listByTank(tank.id),
          equipmentRepo.listByTank(tank.id),
        ]);
        return summariseTank({ tank, loaded, readings, careTasks, equipment, now: new Date() });
      },
    })),
  });
  const summaries = results.flatMap((r) => (r.data ? [r.data] : []));
  return { summaries, isLoading: results.some((r) => r.isLoading) };
}
