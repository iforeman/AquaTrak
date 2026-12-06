import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  READING_LABEL_DEFAULTS,
  loadReadingLabels,
  saveReadingLabel,
} from "./readingLabels";

const { store, settingsRepoMock } = vi.hoisted(() => {
  const store = new Map<string, string>();
  const settingsRepoMock = {
    get: vi.fn(async (key: string, fallback: string): Promise<string> =>
      store.has(key) ? (store.get(key) as string) : fallback,
    ),
    set: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
  };
  return { store, settingsRepoMock };
});

vi.mock("./repos/settings", () => ({ settingsRepo: settingsRepoMock }));

beforeEach(() => {
  store.clear();
});

describe("readingLabels", () => {
  it("returns the default label + unit for every param when nothing is stored", async () => {
    expect(await loadReadingLabels()).toEqual(READING_LABEL_DEFAULTS);
  });

  it("applies saved overrides and keeps the untouched params on their defaults", async () => {
    store.set("label_conductivity", "EC");
    store.set("unit_conductivity", "mS/cm");
    store.set("unit_salinity", "°/L");
    const out = await loadReadingLabels();
    expect(out.conductivity).toEqual({ label: "EC", unit: "mS/cm" });
    expect(out.salinity).toEqual({ label: "Salinity", unit: "°/L" });
    expect(out.temperature).toEqual(READING_LABEL_DEFAULTS.temperature);
    expect(out.kh).toEqual(READING_LABEL_DEFAULTS.kh);
  });

  it("falls back to a default when a stored value is blank", async () => {
    store.set("label_salinity", "   ");
    store.set("unit_conductivity", "");
    const out = await loadReadingLabels();
    expect(out.salinity.label).toBe(READING_LABEL_DEFAULTS.salinity.label);
    expect(out.conductivity.unit).toBe(READING_LABEL_DEFAULTS.conductivity.unit);
  });

  it("saveReadingLabel writes the changed field and returns the values in force", async () => {
    const saved = await saveReadingLabel("kh", { label: "Carbonate" });
    expect(saved).toEqual({ label: "Carbonate", unit: READING_LABEL_DEFAULTS.kh.unit });
    expect(store.get("label_kh")).toBe("Carbonate");
    expect(store.get("unit_kh")).toBeUndefined();
  });

  it("saveReadingLabel keeps the default label when cleared", async () => {
    const saved = await saveReadingLabel("salinity", { label: "" });
    expect(saved.label).toBe(READING_LABEL_DEFAULTS.salinity.label);
    expect(store.get("label_salinity")).toBe(READING_LABEL_DEFAULTS.salinity.label);
  });
});
