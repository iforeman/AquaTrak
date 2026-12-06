import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PRESETS, loadPresets, savePresets } from "./logPresets";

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

describe("logPresets", () => {
  it("returns the default presets when nothing is stored", async () => {
    expect(await loadPresets()).toEqual(DEFAULT_PRESETS);
  });

  it("returns the saved list when one is present", async () => {
    const saved = ["Dose 5 ml", "Gravel clean"];
    await savePresets(saved);
    expect(await loadPresets()).toEqual(saved);
  });

  it("falls back to the defaults when the stored value is not a JSON array", async () => {
    store.set("log_presets", "not-json{");
    expect(await loadPresets()).toEqual(DEFAULT_PRESETS);
  });
});
