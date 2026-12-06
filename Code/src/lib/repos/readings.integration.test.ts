import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { readingsRepo, ReadingForm } from "./readings";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const form = (over: Partial<ReadingForm> = {}): ReadingForm => ({
  ammonia: "0.25", nitrite: "0", nitrate: "20", ph: "7.2",
  temperature: "", tds: "", phosphate: "", chlorine: "", conductivity: "", co2: "",
  iron: "", calcium: "", magnesium: "", copper: "", oxygen: "", salinity: "", iodine: "",
  kh: "0", gh: "", ...over,
});

describe("readings from the WaterTest form (integration)", () => {
  it("saves a prefilled form; 0 is kept, blank is null", async () => {
    await readingsRepo.createFromForm("tank-1", form());
    const [r] = await readingsRepo.listByTank("tank-1");
    expect(r).toMatchObject({ tank_id: "tank-1", ammonia: 0.25, nitrite: 0, nitrate: 20, ph: 7.2, kh: 0, gh: null });
    expect(r!.date_iso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("rejects non-numeric input without writing", async () => {
    await expect(readingsRepo.createFromForm("tank-1", form({ ph: "abc" }))).rejects.toThrow(/Invalid ph/);
    expect(await readingsRepo.listByTank("tank-1")).toHaveLength(0);
  });

  it("temperature blank = null, tds/phosphate/chlorine blank = null", async () => {
    await readingsRepo.createFromForm("tank-1", form());
    const [r] = await readingsRepo.listByTank("tank-1");
    expect(r).toMatchObject({ temperature: null, tds: null, phosphate: null, chlorine: null });
  });

  it("a blank ammonia is stored NULL ('not measured') while a filled nitrate keeps its value", async () => {
    await readingsRepo.createFromForm("tank-1", form({ ammonia: "", nitrate: "10" }));
    const [r] = await readingsRepo.listByTank("tank-1");
    expect(r!.ammonia).toBeNull();
    expect(r!.nitrate).toBe(10);
  });

  it("keeps a measured temperature and tds/phosphate/chlorine values", async () => {
    await readingsRepo.createFromForm(
      "tank-1",
      form({ temperature: "26.5", tds: "300", phosphate: "0.5", chlorine: "0.2" }),
    );
    const [r] = await readingsRepo.listByTank("tank-1");
    expect(r).toMatchObject({ temperature: 26.5, tds: 300, phosphate: 0.5, chlorine: 0.2 });
  });

  it("rejects a negative temperature without writing", async () => {
    await expect(readingsRepo.createFromForm("tank-1", form({ temperature: "-1" }))).rejects.toThrow(/Invalid temperature/);
    expect(await readingsRepo.listByTank("tank-1")).toHaveLength(0);
  });

  it("two readings on the same day: the later one is listed first and create returns its own row", async () => {
    const first = await readingsRepo.createFromForm("tank-1", form({ nitrate: "10" }));
    const second = await readingsRepo.createFromForm("tank-1", form({ nitrate: "40" }));
    expect([first.nitrate, second.nitrate]).toEqual([10, 40]);
    const list = await readingsRepo.listByTank("tank-1");
    expect(list.map((r) => r.nitrate)).toEqual([40, 10]);
  });

  it("stores conductivity and co2 when measured and reads them back", async () => {
    await readingsRepo.createFromForm("tank-1", form({ conductivity: "350", co2: "22" }));
    const [r] = await readingsRepo.listByTank("tank-1");
    expect(r!.conductivity).toBe(350);
    expect(r!.co2).toBe(22);
  });

  it("stores iron, calcium, magnesium, copper, oxygen, salinity, iodine and reads them back", async () => {
    await readingsRepo.createFromForm(
      "tank-1",
      form({ iron: "0.1", calcium: "40", magnesium: "10", copper: "0", oxygen: "7", salinity: "1.5", iodine: "0.06" }),
    );
    const [r] = await readingsRepo.listByTank("tank-1");
    expect(r).toMatchObject({ iron: 0.1, calcium: 40, magnesium: 10, copper: 0, oxygen: 7, salinity: 1.5, iodine: 0.06 });
  });

  it("a reading left without iron/calcium/magnesium/copper/oxygen/salinity/iodine reads them back null", async () => {
    await readingsRepo.createFromForm("tank-1", form());
    const [r] = await readingsRepo.listByTank("tank-1");
    expect(r).toMatchObject({ iron: null, calcium: null, magnesium: null, copper: null, oxygen: null, salinity: null, iodine: null });
  });
});
