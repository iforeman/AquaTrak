import { beforeEach, describe, it, expect, vi } from "vitest";

const { store, settingsRepoMock, tanksList } = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    tanksList: { rows: [] as unknown[] },
    settingsRepoMock: {
      get: vi.fn(async (k: string, d: string): Promise<string> => store.get(k) ?? d),
      set: vi.fn(async (k: string, v: string): Promise<void> => void store.set(k, v)),
    },
  };
});
vi.mock("../lib/repos/settings", () => ({ settingsRepo: settingsRepoMock }));
vi.mock("../lib/repos/tanks", () => ({ tanksRepo: { list: vi.fn(async () => tanksList.rows) } }));

import { openWelcomeOnce, WELCOME_KEY } from "./Welcome";

beforeEach(() => {
  store.clear();
  tanksList.rows = [];
  settingsRepoMock.set.mockClear();
});

describe("openWelcomeOnce", () => {
  it("shows on the very first launch and saves the flag at once", async () => {
    expect(await openWelcomeOnce()).toBe(true);
    expect(settingsRepoMock.set).toHaveBeenCalledWith(WELCOME_KEY, "1");
  });

  it("never shows a second time, with or without an aquarium added since", async () => {
    await openWelcomeOnce();
    expect(await openWelcomeOnce()).toBe(false);
    tanksList.rows = [{ id: "new" }];
    expect(await openWelcomeOnce()).toBe(false);
    tanksList.rows = [];
    expect(await openWelcomeOnce()).toBe(false);
    expect(settingsRepoMock.set).toHaveBeenCalledTimes(1);
  });

  it("does not show on a database that already has a tank", async () => {
    tanksList.rows = [{ id: "t1" }];
    expect(await openWelcomeOnce()).toBe(false);
    expect(settingsRepoMock.set).not.toHaveBeenCalled();
  });
});
