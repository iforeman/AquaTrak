import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { setDbForTests, __resetDb } from "./db";
import { makeTestDb } from "./testdb";
import { settingsRepo } from "./repos/settings";
import {
  identifySpecies,
  analyzeTankPhoto,
  type SpeciesResult,
  type TankDraft,
} from "./ai";
import { invoke } from "@tauri-apps/api/core";
import { AI_CONSENT_KEY, setConsentAsker } from "./aiConsent";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const mockInvoke = vi.mocked(invoke);

beforeEach(async () => {
  setDbForTests(makeTestDb());
  mockInvoke.mockReset();
  await settingsRepo.set(AI_CONSENT_KEY, "1"); // the model tests run with consent given
});
afterEach(() => {
  setConsentAsker(null);
  __resetDb();
});

describe("ai.ts model resolution (settings-backed)", () => {
  it("passes the saved ai:model to identify_species", async () => {
    await settingsRepo.set("ai:model", "qwen3.8:27b-mlx");
    mockInvoke.mockResolvedValueOnce([] as SpeciesResult[]);

    await identifySpecies("QUJD");

    expect(mockInvoke).toHaveBeenCalledWith("identify_species", {
      imageB64: "QUJD",
      model: "qwen3.8:27b-mlx",
    });
  });

  it("passes the saved ai:model to analyze_tank_photo", async () => {
    await settingsRepo.set("ai:model", "my-vision");
    const draft: TankDraft = {
      litres_estimate: 100,
      filter_type: "canister",
      fish: ["neon tetra"],
      has_plants: true,
    };
    mockInvoke.mockResolvedValueOnce(draft);

    const out = await analyzeTankPhoto("QUJD");

    expect(mockInvoke).toHaveBeenCalledWith("analyze_tank_photo", {
      imageB64: "QUJD",
      model: "my-vision",
    });
    expect(out).toEqual(draft);
  });

  it("passes null when ai:model is blank so the backend uses its default", async () => {
    mockInvoke.mockResolvedValueOnce([] as SpeciesResult[]);

    await identifySpecies("QUJD");

    expect(mockInvoke).toHaveBeenCalledWith("identify_species", {
      imageB64: "QUJD",
      model: null,
    });
  });

  it("an explicit non-blank model overrides the saved one", async () => {
    await settingsRepo.set("ai:model", "saved-model");
    mockInvoke.mockResolvedValueOnce([] as SpeciesResult[]);

    await identifySpecies("QUJD", "override-model");

    expect(mockInvoke).toHaveBeenCalledWith("identify_species", {
      imageB64: "QUJD",
      model: "override-model",
    });
  });
});

describe("ai.ts one-time consent gate", () => {
  beforeEach(() => settingsRepo.set(AI_CONSENT_KEY, "0"));

  it("asks once, stores ai:consent=1 on yes, and later calls don't ask again", async () => {
    let asked = 0;
    setConsentAsker(async () => {
      asked++;
      return true;
    });
    mockInvoke.mockResolvedValue([] as SpeciesResult[]);

    await identifySpecies("QUJD");
    await identifySpecies("QUJD");

    expect(asked).toBe(1);
    expect(await settingsRepo.get(AI_CONSENT_KEY, "")).toBe("1");
    expect(mockInvoke).toHaveBeenCalledTimes(2);
  });

  it("'Not now' stops the call before it reaches the model", async () => {
    setConsentAsker(async () => false);

    await expect(analyzeTankPhoto("QUJD")).rejects.toThrow("need your OK");
    expect(mockInvoke).not.toHaveBeenCalled();
    expect(await settingsRepo.get(AI_CONSENT_KEY, "")).toBe("0");
  });

  it("every AI feature goes through the gate", async () => {
    const { analyzeTestStrip, diagnoseFish } = await import("./ai");
    for (const call of [
      () => analyzeTestStrip("QUJD"),
      () => identifySpecies("QUJD"),
      () => diagnoseFish("QUJD"),
      () => analyzeTankPhoto("QUJD"),
    ]) {
      await expect(call()).rejects.toThrow("need your OK");
    }
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  it("two calls at once share one dialog", async () => {
    let asked = 0;
    let answer: (ok: boolean) => void = () => {};
    setConsentAsker(() => {
      asked++;
      return new Promise<boolean>((r) => (answer = r));
    });
    mockInvoke.mockResolvedValue([] as SpeciesResult[]);

    const both = Promise.all([identifySpecies("A"), identifySpecies("B")]);
    await vi.waitFor(() => expect(asked).toBe(1));
    answer(true);
    await both;

    expect(asked).toBe(1);
    expect(mockInvoke).toHaveBeenCalledTimes(2);
  });
});
