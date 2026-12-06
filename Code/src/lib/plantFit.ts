import type { Plant } from "./catalog";

export type LightLevel = "Low" | "Medium" | "High";

export interface PlantEnvironment {
  light: LightLevel;
  co2: boolean;
}

const LIGHT_RANK: Record<LightLevel, number> = { Low: 0, Medium: 1, High: 2 };

const rank = (value: string | undefined): number =>
  LIGHT_RANK[value as LightLevel] ?? 0;

export function plantSuits(plant: Plant, env: PlantEnvironment): boolean {
  const lightOk = rank(env.light) >= rank(plant.lighting);
  const co2Ok = !plant.co2 || env.co2;
  return lightOk && co2Ok;
}

export type { Plant };
