import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { stockRepo } from "./stock";
import { ledgerRepo } from "./ledger";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("stock juvenile flag (integration)", () => {
  it("setJuvenile true -> list shows juvenile true and a ledger event exists", async () => {
    const tankId = "tank-juv";
    const species = "Neon Tetra";

    await stockRepo.add(tankId, species, 4);

    await stockRepo.setJuvenile(tankId, species, true);

    const list = await stockRepo.listByTank(tankId);
    expect(list).toHaveLength(1);
    expect(list[0]!.juvenile).toBe(true);

    const juvenileEvents = (await ledgerRepo.listByTank(tankId)).filter(
      (e) => e.event_type === "stock_juvenile"
    );
    expect(juvenileEvents).toHaveLength(1);
    expect(juvenileEvents[0]!.title).toContain("juvenile");
  });

  it("setJuvenile false -> list shows juvenile false", async () => {
    const tankId = "tank-adult";
    const species = "Neon Tetra";

    await stockRepo.add(tankId, species, 3);

    await stockRepo.setJuvenile(tankId, species, true);
    expect((await stockRepo.listByTank(tankId))[0]!.juvenile).toBe(true);

    await stockRepo.setJuvenile(tankId, species, false);

    const list = await stockRepo.listByTank(tankId);
    expect(list[0]!.juvenile).toBe(false);
  });

  it("setJuvenile on a fish that isn't stocked is a no-op (no fake ledger history)", async () => {
    await stockRepo.setJuvenile("tank-none", "Neon Tetra", true);
    expect(await stockRepo.listByTank("tank-none")).toHaveLength(0);
    expect(await ledgerRepo.listByTank("tank-none")).toHaveLength(0);
  });
});
