import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { tanksRepo } from "./tanks";
import { readingsRepo } from "./readings";
import { stockRepo } from "./stock";
import { ledgerRepo } from "./ledger";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  setDbForTests(makeTestDb());
});
afterEach(() => {
  __resetDb();
  vi.useRealTimers();
});

const tick = async () => {
  vi.setSystemTime(Date.now() + 5);
};

describe("auto ledger events (integration)", () => {
  it("tank / reading / stock add / stock remove each create a ledger event, newest first", async () => {
    const tankId = "tank-auto";
    const species = "Neon Tetra";

    await tanksRepo.create({
      id: tankId,
      name: "Live 40",
      tank_kit_id: "kit-1",
      plants: "",
      is_quarantine: 0,
      is_breeding: 0,
      filtration_config: null,
      ledger_enabled: 0,
    });
    await tick();

    await readingsRepo.create(tankId, {
      ammonia: 0.0,
      nitrite: 0.0,
      nitrate: 5.0,
      ph: 7.2,
      temperature: 24,
      fish_count: 3,
      fish_deaths: 0,
      algae_level: 1,
      gh: 8,
      kh: 4,
      tds: null,
      phosphate: 0.2,
      chlorine: 0.0,
      conductivity: null,
      co2: null,
      iron: null,
      calcium: null,
      magnesium: null,
      copper: null,
      oxygen: null,
      salinity: null,
      iodine: null,
    });
    await tick();

    await stockRepo.add(tankId, species, 3);
    await tick();

    await stockRepo.remove(tankId, species);
    await tick();

    const events = await ledgerRepo.listByTank(tankId);

    expect(events.map((e) => e.event_type)).toEqual([
      "stock_removed",
      "stock_added",
      "water_test",
      "tank_created",
    ]);

    const [stockRemoved, stockAdded, waterTest, tankCreated] = events as [
      (typeof events)[number],
      (typeof events)[number],
      (typeof events)[number],
      (typeof events)[number],
    ];

    expect(tankCreated.source_type).toBe("tanks");
    expect(tankCreated.source_id).toBe(tankId);
    expect(tankCreated.title).toContain("Live 40");
    expect(tankCreated.payload_json).not.toBeNull();
    expect(JSON.parse(tankCreated.payload_json as string)).toMatchObject({ id: tankId, name: "Live 40" });

    expect(waterTest.source_type).toBe("water_readings");
    expect(Number(waterTest.source_id)).toBeGreaterThan(0);
    expect(waterTest.title).toContain("Water test");
    expect(waterTest.payload_json).not.toBeNull();
    expect(JSON.parse(waterTest.payload_json as string)).toMatchObject({ tank_id: tankId, nitrate: 5 });

    expect(stockAdded.source_type).toBe("stock");
    expect(stockAdded.source_id).toBe(species);
    expect(stockAdded.title).toContain(species);
    expect(stockAdded.title).toContain("3");
    expect(stockAdded.payload_json).not.toBeNull();
    expect(JSON.parse(stockAdded.payload_json as string)).toMatchObject({ tank_id: tankId, fish_id: species, qty: 3 });

    expect(stockRemoved.source_type).toBe("stock");
    expect(stockRemoved.source_id).toBe(species);
    expect(stockRemoved.title).toContain(species);
    expect(stockRemoved.title).toContain("3");
    expect(stockRemoved.payload_json).not.toBeNull();
    expect(JSON.parse(stockRemoved.payload_json as string)).toMatchObject({ tank_id: tankId, fish_id: species, qty: 3 });
  });

  it("add() returns its own event even when two land in the same millisecond", async () => {
    const { ledgerRepo } = await import("./ledger");
    const ev = { event_type: "note", subtitle: null, payload_json: null, photo_path: null, note: null, source_type: null, source_id: null };
    const realNow = Date.prototype.toISOString;
    Date.prototype.toISOString = () => "2026-07-01T10:00:00.000Z"; // freeze the clock
    try {
      const a = await ledgerRepo.add("tA", { ...ev, title: "A" });
      const b = await ledgerRepo.add("tB", { ...ev, title: "B" });
      expect([a.title, a.tank_id, b.title, b.tank_id]).toEqual(["A", "tA", "B", "tB"]);
      await ledgerRepo.add("tA", { ...ev, title: "A2" });
      expect((await ledgerRepo.listByTank("tA")).map((e) => e.title)).toEqual(["A2", "A"]);
    } finally {
      Date.prototype.toISOString = realNow;
    }
  });

  it("a fish_birth logbook entry raises the matched stock quantity by qty", async () => {
    const tankId = "tank-birth";
    const species = "White Cloud Mountain Minnow";
    const { logbookRepo } = await import("./ledger");

    const ev = await logbookRepo.addEntry(tankId, {
      kind: "fish_birth",
      title: "Fry spawned",
      qty: 4,
      itemName: species,
    });

    expect(ev.event_type).toBe("fish_birth");
    expect(JSON.parse(ev.payload_json as string)).toEqual({ qty: 4, itemName: species });

    const stock = await stockRepo.listByTank(tankId);
    expect(stock).toHaveLength(1);
    expect(stock[0]!.fish_id).toBe(species);
    expect(stock[0]!.qty).toBe(4);
  });

  it("a birth logs only the birth, not a purchase as well", async () => {
    const { logbookRepo } = await import("./ledger");
    await logbookRepo.addEntry("tank-one-event", {
      kind: "fish_birth",
      title: "Birth: 4 × White Cloud Mountain Minnow",
      qty: 4,
      itemName: "White Cloud Mountain Minnow",
    });
    const events = await ledgerRepo.listByTank("tank-one-event");
    expect(events.map((e) => e.event_type)).toEqual(["fish_birth"]);
  });

  it("a birth stores the catalogue spelling, whatever the case typed", async () => {
    const { logbookRepo } = await import("./ledger");
    await logbookRepo.addEntry("tank-spelling", {
      kind: "fish_birth",
      title: "Birth",
      qty: 1,
      itemName: "  white cloud mountain minnow ",
    });
    expect((await stockRepo.listByTank("tank-spelling"))[0]!.fish_id).toBe("White Cloud Mountain Minnow");
  });

  it("rejects a birth of something not in the catalogue, changing nothing", async () => {
    const { logbookRepo } = await import("./ledger");
    await expect(
      logbookRepo.addEntry("tank-unknown", { kind: "fish_birth", title: "Birth", qty: 1, itemName: "Not a fish" }),
    ).rejects.toThrow(/isn't in the catalogue/);
    await expect(
      logbookRepo.addEntry("tank-unknown", { kind: "plant_multiplied", title: "x", qty: 1, itemName: "" }),
    ).rejects.toThrow(/isn't in the catalogue/);
    expect(await stockRepo.listByTank("tank-unknown")).toEqual([]);
    expect(await ledgerRepo.listByTank("tank-unknown")).toEqual([]);
  });
});
