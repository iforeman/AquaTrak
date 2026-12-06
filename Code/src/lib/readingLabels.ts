import { settingsRepo } from "./repos/settings";

export const READING_PARAMS = [
  "conductivity",
  "kh",
  "temperature",
  "salinity",
] as const;

export type ReadingParam = (typeof READING_PARAMS)[number];

export interface ReadingLabel {
  label: string;
  unit: string;
}

export const READING_LABEL_DEFAULTS: Record<ReadingParam, ReadingLabel> = {
  conductivity: { label: "Conductivity", unit: "µS/cm" },
  kh: { label: "KH", unit: "°KH" },
  temperature: { label: "Temperature", unit: "°C" },
  salinity: { label: "Salinity", unit: "ppt" },
};

const orDefault = (stored: string, fallback: string): string =>
  stored.trim() === "" ? fallback : stored;

export async function loadReadingLabels(): Promise<Record<ReadingParam, ReadingLabel>> {
  const out = {} as Record<ReadingParam, ReadingLabel>;
  for (const param of READING_PARAMS) {
    const defaults = READING_LABEL_DEFAULTS[param];
    const [label, unit] = await Promise.all([
      settingsRepo.get(`label_${param}`, defaults.label),
      settingsRepo.get(`unit_${param}`, defaults.unit),
    ]);
    out[param] = {
      label: orDefault(label, defaults.label),
      unit: orDefault(unit, defaults.unit),
    };
  }
  return out;
}

export async function saveReadingLabel(
  param: ReadingParam,
  patch: Partial<ReadingLabel>,
): Promise<ReadingLabel> {
  const current = READING_LABEL_DEFAULTS[param];
  const label = orDefault(patch.label ?? current.label, current.label);
  const unit = orDefault(patch.unit ?? current.unit, current.unit);
  if (patch.label != null) await settingsRepo.set(`label_${param}`, label);
  if (patch.unit != null) await settingsRepo.set(`unit_${param}`, unit);
  return { label, unit };
}
