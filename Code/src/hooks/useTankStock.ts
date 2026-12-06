import { useQuery } from "@tanstack/react-query";
import { loadTankLoad } from "../lib/tankLoad";

export const useTankStock = (
  tankId: string,
  opts?: { enabled?: boolean; refetchInterval?: number },
) => {
  return useQuery({
    queryKey: ["stock", tankId],
    queryFn: () => loadTankLoad(tankId),
    ...opts,
  });
};
