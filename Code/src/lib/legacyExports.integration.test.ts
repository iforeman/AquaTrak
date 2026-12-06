import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, __resetDb } from "./db";
import { exportSettings, importSettings } from "./backup";
import { settingsRepo } from "./repos/settings";
import { mySpeciesRepo } from "./repos/mySpecies";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("export files after the rename (integration)", () => {
  it("a settings export says AquaTrak", async () => {
    expect((await exportSettings()).app).toBe("AquaTrak");
  });

  it("an AquaTrakV2 settings file from before the rename still imports", async () => {
    const n = await importSettings({ app: "AquaTrakV2", kind: "settings", rows: [{ key: "currency", value: "EUR" }] });
    expect(n).toBe(1);
    expect(await settingsRepo.get("currency", "")).toBe("EUR");
  });

  it("another app's file is refused, naming AquaTrak", async () => {
    await expect(importSettings({ app: "Other", kind: "settings", rows: [] })).rejects.toThrow("Not an AquaTrak settings file");
  });

  it("My species: exports say AquaTrak, and an AquaTrakV2 file still imports", async () => {
    expect((await mySpeciesRepo.exportAll()).app).toBe("AquaTrak");
    const old = { app: "AquaTrakV2", kind: "my_species", version: 1, species: [{ kind: "fish", name: "My Old Fish", notes: "" }] };
    expect(await mySpeciesRepo.importAll(old, "skip")).toEqual({ added: 1, replaced: 0, skipped: 0 });
    await expect(mySpeciesRepo.importAll({ app: "Other", kind: "my_species", species: [] }, "skip")).rejects.toThrow(
      "Not an AquaTrak My species file",
    );
  });
});
