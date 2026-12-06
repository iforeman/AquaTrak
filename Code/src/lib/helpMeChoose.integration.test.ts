import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, __resetDb } from "./db";
import { stockRepo } from "./repos/stock";
import { ledgerRepo } from "./repos/ledger";
import { applySetup } from "./helpMeChoose";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("applySetup (Apply to tank)", () => {
  it("adds every scaled species and a ledger event for each, all finished on return", async () => {
    await applySetup("tank-h", [["Neon Tetra", 10], ["Panda Cory", 6], ["Amano Shrimp", 4]]);
    const stock = await stockRepo.listByTank("tank-h");
    expect(stock.map((s) => [s.fish_id, s.qty]).sort()).toEqual([["Amano Shrimp", 4], ["Neon Tetra", 10], ["Panda Cory", 6]]);
    expect((await ledgerRepo.listByTank("tank-h")).filter((e) => e.event_type === "stock_added")).toHaveLength(3);
  });

  it("applySetup skips a role scaled down to 0 fish instead of failing the whole apply", async () => {
    await applySetup("t0", [["Neon Tetra", 6], ["Otocinclus", 0]]);
    const rows = await stockRepo.listByTank("t0");
    expect(rows.map((r) => [r.fish_id, r.qty])).toEqual([["Neon Tetra", 6]]);
  });
});
