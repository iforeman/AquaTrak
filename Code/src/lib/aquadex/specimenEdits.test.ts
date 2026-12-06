import { describe, it, expect } from "vitest";
import { applyEdits, diffEdits, draftOf, NOTES_ID } from "./specimenEdits";
import type { Specimen } from "./specimen";

const BASE: Specimen = {
  slug: "neon-tetra", category: "fish", origin: "catalogue", name: "Neon Tetra", binomial: "Paracheirodon innesi",
  family: "Characidae", order: null, waterTypes: ["freshwater"], maxSizeCm: 4, groupMin: 6, minTankL: 40, diet: "Omnivore",
  temperamentLabel: "Peaceful", easeLabel: "Beginner", careStars: 1, temperamentStars: 1, placement: null, co2: null,
  lighting: null, growthRate: null, personality: [], careTips: [], ph: { min: 6, max: 7 }, tempC: { min: 20, max: 26 },
  gh: null, kh: null, sg: null, habitat: "Amazon", appearance: null, otherNames: [], texts: [{ id: "sec-a", title: "A", body: "a" }],
};

describe("draftOf / diffEdits", () => {
  it("an untouched draft changes nothing", () => {
    expect(diffEdits(BASE, draftOf(BASE))).toEqual({ edits: {}, errors: [] });
  });

  it("keeps only the changed fields, with numbers and ranges parsed", () => {
    const d = { ...draftOf(BASE), name: "Neon", maxSizeCm: "3.5", phMin: "5.5", phMax: "7", ghMin: "1", ghMax: "10", diet: "", easeLabel: "Intermediate", notes: " mine " };
    expect(diffEdits(BASE, d)).toEqual({
      edits: { name: "Neon", maxSizeCm: 3.5, ph: { min: 5.5, max: 7 }, gh: { min: 1, max: 10 }, diet: null, easeLabel: "Intermediate", notes: "mine" },
      errors: [],
    });
  });

  it("refuses a blank name, a half range and min above max", () => {
    const d = { ...draftOf(BASE), name: " ", khMin: "4", phMin: "8", phMax: "6" };
    const { errors } = diffEdits(BASE, d);
    expect(errors).toEqual(["Give it a name.", "pH: the minimum is above the maximum.", "KH (°dKH): fill in both ends, or neither."]);
  });

  it("clearing both ends of a range removes it", () => {
    expect(diffEdits(BASE, { ...draftOf(BASE), tempCMin: "", tempCMax: "" }).edits).toEqual({ tempC: null });
  });
});

describe("applyEdits", () => {
  it("no edits returns the same specimen", () => {
    expect(applyEdits(BASE, {})).toBe(BASE);
    expect(applyEdits(BASE, null)).toBe(BASE);
  });

  it("lays the edits over the catalogue values and keeps the stars in step", () => {
    const s = applyEdits(BASE, { name: "Neon", kh: { min: 0, max: 4 }, easeLabel: "Advanced", temperamentLabel: null, diet: null });
    expect(s.name).toBe("Neon");
    expect(s.kh).toEqual({ min: 0, max: 4 });
    expect(s.careStars).toBe(3);
    expect(s.temperamentLabel).toBeNull();
    expect(s.temperamentStars).toBeNull();
    expect(s.diet).toBeNull();
    expect(s.ph).toEqual(BASE.ph);
    expect(BASE.name).toBe("Neon Tetra"); // never changes the input
  });

  it("notes become a My notes section after the catalogue's own", () => {
    const s = applyEdits(BASE, { notes: "Breeds in my 60 L" });
    expect(s.texts.map((t) => t.id)).toEqual(["sec-a", NOTES_ID]);
    expect(s.texts[1]).toEqual({ id: NOTES_ID, title: "My notes", body: "Breeds in my 60 L" });
  });

  it("a stored null name or binomial never blanks them", () => {
    expect(applyEdits(BASE, { name: null, binomial: null }).name).toBe("Neon Tetra");
  });

  it("round-trips: the draft of an edited specimen diffs back to the same edits", () => {
    const edits = { name: "Neon", gh: { min: 1, max: 8 }, notes: "n" };
    expect(diffEdits(BASE, draftOf(applyEdits(BASE, edits), "n")).edits).toEqual(edits);
  });
});
