import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { mySpeciesRepo, type MySpeciesInput } from "./mySpecies";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const makeRow = (over: Partial<MySpeciesInput> = {}): MySpeciesInput => ({
  kind: "fish",
  name: "My Fancy Fish",
  care_level: "Easy",
  temperament: "Peaceful",
  ...over,
});

describe("mySpeciesRepo (integration, migration 0021)", () => {
  it("saves a row, lists it, and updates it in place by id", async () => {
    const id = await mySpeciesRepo.save(makeRow());
    expect(id).toBeTypeOf("number");
    expect(await mySpeciesRepo.get(id)).toBeDefined();

    let rows = await mySpeciesRepo.list();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.name).toBe("My Fancy Fish");
    expect(rows[0]!.care_level).toBe("Easy");
    expect(rows[0]!.notes).toBe("");

    const again = await mySpeciesRepo.save(makeRow({ id, care_level: "Advanced", notes: "tricky" }));
    expect(again).toBe(id);
    rows = await mySpeciesRepo.list();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toBe(id);
    expect(rows[0]!.care_level).toBe("Advanced");
    expect(rows[0]!.notes).toBe("tricky");
  });

  it("keeps an unset column null", async () => {
    const id = await mySpeciesRepo.save(makeRow({ max_size_cm: 5 }));
    const row = await mySpeciesRepo.get(id);
    expect(row?.max_size_cm).toBe(5);
    expect(row?.ph_min).toBeNull();
    expect(row?.group_min).toBeNull();
    expect(row?.photo_data).toBeNull();
  });

  it("refuses a name that matches a vendor fish or plant, case-insensitively", async () => {
    await expect(
      mySpeciesRepo.save(makeRow({ name: "java fern" })),
    ).rejects.toThrow("A species with this name is already in the Aquadex");
    await expect(
      mySpeciesRepo.save(makeRow({ name: "Afra Cichlid" })),
    ).rejects.toThrow("A species with this name is already in the Aquadex");
  });
});

describe("mySpeciesRepo export / import (T111 part 3)", () => {
  it("export then import into a fresh db adds every row; again with skip skips, with replace replaces", async () => {
    await mySpeciesRepo.save(makeRow({ name: "Fish A" }));
    await mySpeciesRepo.save(makeRow({ name: "Moss B", kind: "plant", placement: "Foreground" }));
    const file = JSON.parse(JSON.stringify(await mySpeciesRepo.exportAll()));
    expect(file).toMatchObject({ app: "AquaTrak", kind: "my_species", version: 1 });

    __resetDb();
    setDbForTests(makeTestDb());
    expect(await mySpeciesRepo.importAll(file, "skip")).toEqual({ added: 2, replaced: 0, skipped: 0 });
    expect((await mySpeciesRepo.list()).map((r) => r.name)).toEqual(["Fish A", "Moss B"]);
    expect((await mySpeciesRepo.list())[1]!.placement).toBe("Foreground");

    expect(await mySpeciesRepo.importAll(file, "skip")).toEqual({ added: 0, replaced: 0, skipped: 2 });
    expect(await mySpeciesRepo.importAll(file, "replace")).toEqual({ added: 0, replaced: 2, skipped: 0 });
    expect(await mySpeciesRepo.list()).toHaveLength(2);
  });

  it("skips a row named like a catalogue species, and refuses a wrong file", async () => {
    const file = { app: "AquaTrak", kind: "my_species", version: 1, species: [{ kind: "fish", name: "Neon Tetra", notes: "" }] };
    expect(await mySpeciesRepo.importAll(file, "replace")).toEqual({ added: 0, replaced: 0, skipped: 1 });
    await expect(mySpeciesRepo.importAll({ app: "Other", kind: "settings" }, "skip")).rejects.toThrow(
      "Not an AquaTrak My species file",
    );
  });
});

describe("mySpeciesRepo KH (migration 0027)", () => {
  it("stores GH and KH on insert and on update", async () => {
    const id = await mySpeciesRepo.save(makeRow({ gh_min: 4, gh_max: 12, kh_min: 2, kh_max: 8 }));
    let row = await mySpeciesRepo.get(id);
    expect([row!.gh_min, row!.gh_max, row!.kh_min, row!.kh_max]).toEqual([4, 12, 2, 8]);
    await mySpeciesRepo.save(makeRow({ id, kh_min: 3, kh_max: 6 }));
    row = await mySpeciesRepo.get(id);
    expect([row!.kh_min, row!.kh_max]).toEqual([3, 6]);
    expect(row!.name).toBe("My Fancy Fish");
  });
});
