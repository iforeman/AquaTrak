import { describe, it, expect } from "vitest";
import {
  reduce,
  spreadCm,
  floorUse,
  fitIssue,
  initialState,
  UNDO_CAP,
  type ScapeItem,
  type ScapeState,
} from "./scape";

const rock = (id: string, x = 0, layer: 0 | 1 | 2 = 0): ScapeItem => ({
  id, t: "rock", kind: "seiryu", x, layer, s: 1, flip: false,
});
const wood = (id: string, x = 0, layer: 0 | 1 | 2 = 1): ScapeItem => ({
  id, t: "wood", kind: "manzanita", x, layer, s: 1, flip: false,
});
const stem = (id: string, maxHeightCm: number, x = 0): ScapeItem => ({
  id, t: "plant", name: "Rotala", x, layer: 0, s: 1, flip: false,
  category: "Stem", maxHeightCm,
});
const rosette = (id: string, maxHeightCm: number, x = 0): ScapeItem => ({
  id, t: "plant", name: "Vallisneria", x, layer: 0, s: 1, flip: false,
  category: "Rosette", maxHeightCm,
});

describe("scape reducer", () => {
  it("starts empty with empty history", () => {
    expect(initialState).toEqual({ items: [], undo: [], redo: [] });
  });

  it("add appends the item and records an undo snapshot", () => {
    const s = reduce(initialState, { type: "add", item: rock("r1") });
    expect(s.items).toHaveLength(1);
    expect(s.items[0]).toMatchObject({ id: "r1", t: "rock" });
    expect(s.undo).toHaveLength(1); // the empty state captured before the add
    expect(s.redo).toHaveLength(0);
  });

  it("move sets the item's x", () => {
    const s = reduce(reduce(initialState, { type: "add", item: rock("r1", 4) }),
      { type: "move", id: "r1", x: 30 });
    expect(s.items[0]!.x).toBe(30);
  });

  it("scale sets the item's scale", () => {
    const s = reduce(reduce(initialState, { type: "add", item: wood("w1") }),
      { type: "scale", id: "w1", s: 1.5 });
    expect(s.items[0]!.s).toBe(1.5);
  });

  it("flip toggles the item's mirror flag", () => {
    let s = reduce(initialState, { type: "add", item: rock("r1") });
    expect(s.items[0]!.flip).toBe(false);
    s = reduce(s, { type: "flip", id: "r1" });
    expect(s.items[0]!.flip).toBe(true);
    s = reduce(s, { type: "flip", id: "r1" });
    expect(s.items[0]!.flip).toBe(false);
  });

  it("duplicate inserts a copy with a fresh unique id", () => {
    let s = reduce(initialState, { type: "add", item: rock("r1") });
    s = reduce(s, { type: "duplicate", id: "r1" });
    expect(s.items).toHaveLength(2);
    const dup = s.items.find((i) => i.id !== "r1")!;
    expect(dup.id).toBe("r1#1");
    expect(dup).toMatchObject({ t: "rock", kind: "seiryu", x: 5 }); // offset so it shows
    s = reduce(s, { type: "duplicate", id: "r1" });
    expect(s.items.map((i) => i.id).sort()).toEqual(["r1", "r1#1", "r1#2"]);
  });

  it("remove drops the item by id", () => {
    let s = reduce(initialState, { type: "add", item: rock("r1") });
    s = reduce(s, { type: "add", item: wood("w1") });
    s = reduce(s, { type: "remove", id: "r1" });
    expect(s.items.map((i) => i.id)).toEqual(["w1"]);
  });

  it("a targeting action on a missing id is a no-op (no history noise)", () => {
    let s = reduce(initialState, { type: "add", item: rock("r1") });
    const before = s;
    s = reduce(s, { type: "move", id: "nope", x: 99 });
    expect(s).toBe(before);
    s = reduce(s, { type: "remove", id: "nope" });
    expect(s).toBe(before);
  });

  it("undo / redo round-trips through the action", () => {
    let s = reduce(initialState, { type: "add", item: rock("r1") });
    s = reduce(s, { type: "add", item: wood("w1") }); // 2 items
    expect(s.items).toHaveLength(2);
    s = reduce(s, { type: "undo" });
    expect(s.items).toHaveLength(1);
    expect(s.redo).toHaveLength(1); // the committed step sits on redo
    s = reduce(s, { type: "redo" });
    expect(s.items).toHaveLength(2);
    expect(s.redo).toHaveLength(0);
  });

  it("a new action after undo clears the redo stack", () => {
    let s = reduce(initialState, { type: "add", item: rock("r1") });
    s = reduce(s, { type: "add", item: wood("w1") });
    s = reduce(s, { type: "undo" });
    s = reduce(s, { type: "undo" });
    expect(s.redo).toHaveLength(2);
    s = reduce(s, { type: "add", item: stem("p1", 20) });
    expect(s.redo).toHaveLength(0);
    expect(s.items.map((i) => i.id)).toEqual(["p1"]);
  });

  it("undo and redo on an empty history are no-ops", () => {
    expect(reduce(initialState, { type: "undo" })).toBe(initialState);
    expect(reduce(initialState, { type: "redo" })).toBe(initialState);
  });
});

describe("undo history is capped", () => {
  it("keeps only the most recent 80 snapshots and discards older ones", () => {
    let s: ScapeState = initialState;
    for (let i = 0; i < 85; i++) s = reduce(s, { type: "add", item: rock(`r${i}`, i) });
    expect(s.items).toHaveLength(85);
    expect(s.undo).toHaveLength(UNDO_CAP); // 80, not 84/85
    expect(UNDO_CAP).toBe(80);

    for (let i = 0; i < UNDO_CAP; i++) s = reduce(s, { type: "undo" });
    expect(s.items).toHaveLength(5);
    expect(s.items[0]!.id).toBe("r0");
    expect(s.items[4]!.id).toBe("r4");

    expect(reduce(s, { type: "undo" })).toBe(s);
  });
});

describe("floorUse", () => {
  it("is zero for an empty layout", () => {
    expect(floorUse([], { w: 60, d: 40 })).toBe(0);
  });

  it("a rock covers its own w×d×0.55 and a wood its w×d×0.12, not a share of the tank", () => {
    expect(floorUse([rock("r1")], { w: 60, d: 40 })).toBeCloseTo((15 * 10 * 0.55) / 2400, 5);
    expect(floorUse([wood("w1")], { w: 60, d: 40 })).toBeCloseTo((35 * 15 * 0.12) / 2400, 5);
    expect(floorUse([rock("r1")], { w: 120, d: 50 })).toBeLessThan(floorUse([rock("r1")], { w: 60, d: 40 }));
  });

  it("scale grows the footprint by s², floating plants and unknown kinds cover nothing", () => {
    const big = { ...rock("r1"), s: 2 };
    expect(floorUse([big], { w: 60, d: 40 })).toBeCloseTo((15 * 10 * 0.55 * 4) / 2400, 5);
    const floater = { ...rosette("f1", 30), category: "Floating" };
    expect(floorUse([floater], { w: 60, d: 40 })).toBe(0);
    expect(floorUse([{ ...rock("x"), kind: "moon-rock" }], { w: 60, d: 40 })).toBe(0);
  });

  it("a stem plant's circular footprint shares the floor (pi*spread^2/4)/(w*d)", () => {
    const expected = (Math.PI * 144) / 4 / (60 * 40);
    expect(floorUse([stem("p1", 30)], { w: 60, d: 40 })).toBeCloseTo(expected, 5);
    expect(floorUse([stem("p1", 30)], { w: 60, d: 40 })).toBeCloseTo(0.0471, 4);
  });

  it("a rosette's footprint scales with its 0.7x-height spread", () => {
    const expected = (Math.PI * 441) / 4 / (60 * 40); // spread 0.7*30 = 21
    expect(floorUse([rosette("p1", 30)], { w: 60, d: 40 })).toBeCloseTo(expected, 5);
  });

  it("sums mixed items and clamps to 100%", () => {
    const rose = (Math.PI * 441) / 4 / (60 * 40);
    const mixed = floorUse([rock("r1"), rosette("p1", 30)], { w: 60, d: 40 });
    expect(mixed).toBeCloseTo((15 * 10 * 0.55) / 2400 + rose, 5);

    const huge = Array.from({ length: 40 }, (_, i) => ({ ...rock(`r${i}`), s: 2 }));
    expect(floorUse(huge, { w: 60, d: 40 })).toBe(1); // clamped
  });

  it("a zero-size tank floor reports zero", () => {
    expect(floorUse([rock("r1")], { w: 0, d: 40 })).toBe(0);
  });
});

describe("fitIssue", () => {
  it("flags a non-stem plant taller than 92% of the tank height", () => {
    expect(fitIssue({ category: "Rosette", maxHeightCm: 50 }, { h: 40, d: 40 })).toBe("too tall");
    expect(fitIssue({ category: "Fern", maxHeightCm: 40 }, { h: 40, d: 40 })).toBe("too tall");
  });

  it("exempts stem plants from the height test", () => {
    expect(fitIssue({ category: "Stem", maxHeightCm: 50 }, { h: 40, d: 40 })).toBeNull();
  });

  it("flags a plant whose spread exceeds 90% of the tank depth", () => {
    expect(fitIssue({ category: "Rosette", maxHeightCm: 33 }, { h: 40, d: 20 })).toBe("too wide");
  });

  it("a stem can still be too wide but is never too tall", () => {
    expect(fitIssue({ category: "Stem", maxHeightCm: 5 }, { h: 40, d: 10 })).toBe("too wide");
  });

  it("reports the height problem first when both trip", () => {
    expect(fitIssue({ category: "Bulb", maxHeightCm: 80 }, { h: 40, d: 40 })).toBe("too tall");
  });

  it("reports null when the plant fits both dimensions", () => {
    expect(fitIssue({ category: "Rosette", maxHeightCm: 30 }, { h: 40, d: 40 })).toBeNull();
    expect(fitIssue({ category: "Stem", maxHeightCm: 5 }, { h: 40, d: 40 })).toBeNull();
  });
});

describe("spreadCm by category", () => {
  it("stems are a fixed 12cm gap", () => {
    expect(spreadCm({ category: "Stem", maxHeightCm: 99 })).toBe(12);
  });
  it("rosettes and bulbs spread to 0.7x height", () => {
    expect(spreadCm({ category: "Rosette", maxHeightCm: 30 })).toBeCloseTo(21, 5);
    expect(spreadCm({ category: "Bulb", maxHeightCm: 30 })).toBeCloseTo(21, 5);
  });
  it("ferns and rhizomes spread to 0.6x height", () => {
    expect(spreadCm({ category: "Fern", maxHeightCm: 30 })).toBeCloseTo(18, 5);
    expect(spreadCm({ category: "Rhizome", maxHeightCm: 30 })).toBeCloseTo(18, 5);
  });
  it("any other category defaults to a 10cm spread", () => {
    expect(spreadCm({ category: "Moss", maxHeightCm: 30 })).toBe(10);
    expect(spreadCm({ category: undefined })).toBe(10);
  });
});

describe("review fixes", () => {
  it("layer moves an item between back / mid / front with undo", () => {
    let st = reduce(initialState, { type: "add", item: rock("r1") });
    st = reduce(st, { type: "layer", id: "r1", layer: 2 });
    expect(st.items[0]!.layer).toBe(2);
    st = reduce(st, { type: "undo" });
    expect(st.items[0]!.layer).toBe(0);
  });

  it("ignores a zero, negative or NaN scale", () => {
    const st = reduce(initialState, { type: "add", item: rock("r1") });
    for (const s of [0, -1, NaN]) expect(reduce(st, { type: "scale", id: "r1", s })).toBe(st);
  });

  it("a catalogue plant (maxHeightCm) passes straight into the helpers", async () => {
    const { plantCatalog } = await import("./catalog");
    const fern = (await plantCatalog()).find((p) => p.category === "Fern" && (p.maxHeightCm ?? 0) > 0)!;
    expect(spreadCm(fern)).toBeCloseTo(0.6 * fern.maxHeightCm!, 5);
  });

  it("offers 5 rocks and 5 woods", async () => {
    const { ROCK_KINDS, WOOD_KINDS } = await import("./scape");
    expect([ROCK_KINDS.length, WOOD_KINDS.length]).toEqual([5, 5]);
  });
});

describe("live gestures (T52 part 3 review)", () => {
  const start = () => reduce(initialState, { type: "add", item: rock("r1") });

  it("a drag of many moves is one undo step", () => {
    let s = start();
    for (const x of [11, 12, 13, 14]) s = reduce(s, { type: "move", id: "r1", x });
    expect(s.undo).toHaveLength(2); // add + the whole drag
    s = reduce(s, { type: "undo" });
    expect(s.items[0]!.x).toBe(rock("r1").x);
  });

  it("settle ends the gesture, so the next drag is its own step", () => {
    let s = reduce(start(), { type: "move", id: "r1", x: 20 });
    s = reduce(s, { type: "settle" });
    s = reduce(s, { type: "move", id: "r1", x: 30 });
    expect(s.undo).toHaveLength(3);
    expect(reduce(s, { type: "undo" }).items[0]!.x).toBe(20);
  });

  it("a slider sweep is one step, and a different item starts a new one", () => {
    let s = start();
    s = reduce(s, { type: "add", item: rock("r2") });
    for (const v of [1.1, 1.2, 1.3]) s = reduce(s, { type: "scale", id: "r1", s: v });
    s = reduce(s, { type: "scale", id: "r2", s: 2 });
    expect(s.undo).toHaveLength(4);
  });

  it("settle with no live gesture changes nothing", () => {
    const s = start();
    expect(reduce(s, { type: "settle" })).toBe(s);
  });
});
