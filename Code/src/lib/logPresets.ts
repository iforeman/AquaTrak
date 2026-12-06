import { settingsRepo } from "./repos/settings";

export const LOG_PRESETS_KEY = "log_presets";

export const DEFAULT_PRESETS = [
  "Water change",
  "Fertiliser dose",
  "Filter clean",
  "Added species",
  "Removed item",
  "Gravel clean",
];

export async function loadPresets(): Promise<string[]> {
  try {
    const raw = await settingsRepo.get(LOG_PRESETS_KEY, JSON.stringify(DEFAULT_PRESETS));
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === "string")) {
      return parsed;
    }
    return DEFAULT_PRESETS;
  } catch {
    return DEFAULT_PRESETS;
  }
}

export async function savePresets(list: string[]): Promise<void> {
  await settingsRepo.set(LOG_PRESETS_KEY, JSON.stringify(list));
}
