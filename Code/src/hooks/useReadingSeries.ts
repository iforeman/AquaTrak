import { useQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";

export type ReadingPoint = {
  date_iso: string;
  nitrite: number | null;
  nitrate: number | null;
  ph: number | null;
  gh: number | null;
  kh: number | null;
  conductivity: number | null;
  co2: number | null;
  ammonia: number | null;
  temperature: number | null;
  tds: number | null;
  phosphate: number | null;
  iron: number | null;
  calcium: number | null;
  magnesium: number | null;
  copper: number | null;
  oxygen: number | null;
  salinity: number | null;
  iodine: number | null;
};

export const useReadingSeries = (tankId: string, fromIso: string) =>
  useQuery<ReadingPoint[]>({
    queryKey: ["reading-series", tankId, fromIso],
    queryFn: () => invoke<ReadingPoint[]>("reading_series", { tankId, fromIso }),
    enabled: !!tankId,
  });
