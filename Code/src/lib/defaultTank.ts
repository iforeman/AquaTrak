import { settingsRepo } from "./repos/settings";

const DEFAULT_TANK_KEY = "tank.default";

export async function getDefaultTankId(): Promise<string | null> {
  const id = await settingsRepo.get(DEFAULT_TANK_KEY, "");
  return id === "" ? null : id;
}

export async function setDefaultTankId(id: string | null): Promise<void> {
  await settingsRepo.set(DEFAULT_TANK_KEY, id ?? "");
}

export function startupTank(ids: string[], defaultId: string | null): string | null {
  return defaultId !== null && ids.includes(defaultId) ? defaultId : null;
}
