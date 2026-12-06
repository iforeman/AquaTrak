import { describe, it, expect } from "vitest";
import { portraitPlan, type ShownPhoto } from "./SpecimenPortrait";
import { careStripFor, statsFor } from "./FlipCard";
import type { Specimen } from "../../lib/aquadex/specimen";
import flip from "./FlipCard.tsx?raw";
import extras from "./SpecimenExtras.tsx?raw";
import map from "../../lib/mySpeciesMap.ts?raw";

const p = (id: number): ShownPhoto => ({ id, slug: "x", photo_path: `images/${id}.webp`, caption: null, created_at: "", sex: null, src: `asset://${id}` });

describe("the portrait is filled first", () => {
  it("no photo, one added picture: it becomes the portrait and More pictures is empty", () => {
    expect(portraitPlan(null, null, [p(1)])).toEqual({ portrait: "asset://1", from: "added", more: [] });
  });
  it("no photo, three added: the first is the portrait, the other two are More pictures", () => {
    const r = portraitPlan(null, undefined, [p(1), p(2), p(3)]);
    expect(r.portrait).toBe("asset://1");
    expect(r.more.map((x) => x.id)).toEqual([2, 3]);
  });
  it("a built-in photo stays the portrait; every added picture is in More pictures", () => {
    expect(portraitPlan("asset://built", null, [p(1), p(2)])).toMatchObject({ portrait: "asset://built", from: "built-in", more: [p(1), p(2)] });
  });
  it("a species the user added uses its own photo first", () => {
    expect(portraitPlan(null, "data:image/jpeg;base64,x", [p(1)])).toMatchObject({ portrait: "data:image/jpeg;base64,x", from: "own", more: [p(1)] });
  });
  it("nothing at all: the empty placeholder", () => {
    expect(portraitPlan(null, null, [])).toEqual({ portrait: null, from: "none", more: [] });
  });
  it("the card and the gallery share the one plan", () => {
    expect(flip).toContain('<SpecimenPortrait specimen={specimen} className="h-full w-full" />');
    expect(extras).toContain("const { more: photos, from } = usePortraitPlan(specimen);");
    expect(extras).toContain("used as the portrait");
  });
});

const S = (x: Partial<Specimen>) => ({ category: "plant", placement: null, co2: null, easeLabel: null, diet: null, temperamentLabel: null, maxSizeCm: null, growthRate: null, lighting: null, groupMin: null, tempC: null, ...x }) as Specimen;

describe("Placement, CO₂ and Care in the Height / Growth / Light layout", () => {
  it("a plant's second strip", () => {
    expect(careStripFor(S({ placement: "Midground", co2: true, easeLabel: "Beginner" }))).toEqual([["Placement", "Midground"], ["CO₂", "Needed"], ["Care", "Beginner"]]);
    expect(careStripFor(S({ co2: false }))).toEqual([["Placement", "—"], ["CO₂", "Not needed"], ["Care", "—"]]);
  });
  it("a fish's second strip", () => {
    expect(careStripFor(S({ category: "fish", diet: "Omnivore", temperamentLabel: "Peaceful", easeLabel: "Intermediate" }))).toEqual([["Diet", "Omnivore"], ["Temperament", "Peaceful"], ["Care", "Intermediate"]]);
  });
  it("both strips are drawn by the same StatStrip, and the old rows and footer are gone", () => {
    expect(statsFor(S({}), { length: "cm", temp: "C", volume: "L" } as never).map(([l]) => l)).toEqual(["Height", "Growth", "Light"]);
    expect(flip).toContain('<StatStrip cells={stats} label="Size and growth" />');
    expect(flip).toContain('<StatStrip cells={careStripFor(specimen)} label="Care" />');
    expect(flip).not.toContain("SpecRow");
    expect(flip).not.toContain("<footer");
  });
  it("a plant the user added carries CO₂, care level and height to the card", () => {
    expect(map).toContain("co2: row.co2_required == null ? undefined : !!row.co2_required");
    expect(map).toContain("careLevel: row.care_level ?? undefined");
  });
});
