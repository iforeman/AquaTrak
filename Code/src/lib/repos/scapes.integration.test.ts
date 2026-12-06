import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { scapesRepo, parseScape, debouncedSave } from "./scapes";
import type { ScapeItem } from "../scape";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const sample = (): ScapeItem[] => [
  { id: "rock-1", t: "rock", kind: "seiryu", x: 12, layer: 0, s: 1, flip: false },
  { id: "wood-1", t: "wood", kind: "manzanita", x: 30, layer: 2, s: 1.5, flip: true },
];

describe("scapesRepo (integration, migration 0007)", () => {
  it("load() returns null when the tank has no scape", async () => {
    expect(await scapesRepo.load("tank-none")).toBeNull();
  });

  it("save() then load() round-trips the items for the tank", async () => {
    const items = sample();
    await scapesRepo.save("tank-1", items);

    expect(await scapesRepo.load("tank-1")).toEqual(items);
  });

  it("save() overwrites a tank's scape on a second save", async () => {
    await scapesRepo.save("tank-2", sample());
    expect(await scapesRepo.load("tank-2")).toHaveLength(2);

    const next: ScapeItem[] = [{ id: "rock-2", t: "rock", kind: "lava", x: 0, layer: 1, s: 1, flip: false }];
    await scapesRepo.save("tank-2", next);

    const loaded = await scapesRepo.load("tank-2");
    expect(loaded).toEqual(next);
    expect(loaded).toHaveLength(1);
  });

  it("each tank keeps its own scape independently", async () => {
    await scapesRepo.save("tank-a", sample());
    await scapesRepo.save("tank-b", []);

    expect(await scapesRepo.load("tank-a")).toHaveLength(2);
    expect(await scapesRepo.load("tank-b")).toEqual([]);
    expect(await scapesRepo.load("tank-c")).toBeNull();
  });

  it("parseScape tolerates a malformed row without throwing", async () => {
    expect(parseScape("{not json")).toEqual([]);
    expect(parseScape("[]")).toEqual([]);
    expect(parseScape('{"a":1}')).toEqual([]);
  });

  it("parseScape drops malformed items and keeps good ones", () => {
    const good = sample()[0];
    const json = JSON.stringify([good, null, { id: "x", t: "fish", x: 1, layer: 0, s: 1 }, { ...good, id: "y", layer: 5 }, { ...good, id: "z", s: 0 }]);
    expect(parseScape(json)).toEqual([good]);
  });
});

describe("debouncedSave", () => {
  it("writes a burst of edits once, with the last items", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const saver = debouncedSave(save, 400);
    saver.schedule("t1", []);
    saver.schedule("t1", sample());
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith("t1", sample());
    vi.useRealTimers();
  });

  it("flush writes a pending save now, and only once", () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const saver = debouncedSave(save, 400);
    saver.schedule("t1", sample());
    saver.flush();
    saver.flush();
    vi.advanceTimersByTime(1000);
    expect(save).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
