import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("../../lib/repos/mySpecies", () => ({ mySpeciesRepo: { save: vi.fn(), list: vi.fn(), remove: vi.fn() } }));
vi.mock("../../lib/repos/settings", () => ({ settingsRepo: { get: vi.fn(async (_k: string, d: string) => d) } }));

import { MySpeciesForm, MySpeciesDialog, draftFrom, draftToInput } from "./MySpeciesForm";
import type { MySpecies } from "../../lib/repos/mySpecies";
import aquadexSrc from "../../screens/Aquadex.tsx?raw";
import spotlightSrc from "./SpecimenSpotlight.tsx?raw";

const noop = () => {};

describe("MySpeciesForm (T111)", () => {
  it("a fish draft saves as kind fish with its name, blanks as null and °F stored as °C", () => {
    const d = { ...draftFrom(undefined, "F"), name: " Blue Ram ", temp_min: "77", group_min: "2", placement: "Floating" };
    const input = draftToInput(d, "F");
    expect(input.kind).toBe("fish");
    expect(input.name).toBe("Blue Ram");
    expect(input.temp_min_c).toBeCloseTo(25);
    expect(input.group_min).toBe(2);
    expect(input.family).toBeNull();
    expect(input.placement).toBeNull(); // plant-only field dropped for a fish
  });

  it("24-issues-05: lays out in 4 columns and the dialog is titled Add to Aquadex", () => {
    const h = renderToStaticMarkup(<MySpeciesForm onSaved={noop} onCancel={noop} />);
    expect(h).toContain("grid grid-cols-2 gap-2 @2xl:grid-cols-4 lg:grid-cols-4");
    expect(MySpeciesDialog.toString()).toContain("Add to Aquadex");
  });

  it("a plant keeps its care level and height", () => {
    const d = { ...draftFrom({ kind: "plant", name: "Moss" } as MySpecies, "C"), care_level: "Easy", max_size_cm: "12" };
    expect(draftToInput(d, "C")).toMatchObject({ care_level: "Easy", max_size_cm: 12 });
  });

  it("an edit round-trips through the draft and keeps its id", () => {
    const row = { id: 7, kind: "invert", name: "Tiger Snail", temp_min_c: 22, tds_min: 150, notes: "" } as MySpecies;
    const input = draftToInput(draftFrom(row, "C"), "C", row.id);
    expect(input).toMatchObject({ id: 7, kind: "invert", temp_min_c: 22, tds_min: 150 });
  });

  it("choosing Plant shows Placement and hides Swim zone", () => {
    const plant = renderToStaticMarkup(<MySpeciesForm initial={{ kind: "plant", name: "Moss" } as MySpecies} onSaved={noop} onCancel={noop} />);
    expect(plant).toContain("Placement");
    expect(plant).toContain(">CO₂</span>"); // 24-issues-05: a dropdown like Light and Growth
    expect(plant).toContain(">Care level</span>");
    expect(plant).not.toContain("Swim zone");
    const fish = renderToStaticMarkup(<MySpeciesForm onSaved={noop} onCancel={noop} />);
    expect(fish).toContain("Swim zone");
    expect(fish).not.toContain("Placement");
    expect(fish).not.toContain("TDS min"); // invertebrates only
  });

  it("the save path shows the repo's error text, and the Aquadex wires the form in", () => {
    const src = MySpeciesForm.toString();
    expect(src).toContain("setError(e instanceof Error ? e.message");
    expect(aquadexSrc).toContain("Add to Aquadex");
    expect(aquadexSrc).not.toContain("My species");
    expect(spotlightSrc).toContain("<MySpeciesActions");
  });
});

describe("MySpeciesForm KH (0027)", () => {
  it("a fish keeps its GH and KH; a plant drops them", () => {
    const fish = draftToInput({ ...draftFrom(undefined, "C"), name: "Ram", gh_min: "4", gh_max: "12", kh_min: "2", kh_max: "8" }, "C");
    expect([fish.gh_min, fish.gh_max, fish.kh_min, fish.kh_max]).toEqual([4, 12, 2, 8]);
    const plant = draftToInput({ ...draftFrom(undefined, "C"), kind: "plant", name: "Moss", kh_min: "2", kh_max: "8" }, "C");
    expect([plant.kh_min, plant.kh_max]).toEqual([null, null]);
  });

  it("fish and invertebrates get KH fields next to GH", () => {
    const html = renderToStaticMarkup(<MySpeciesForm onSaved={noop} onCancel={noop} />);
    expect(html).toContain("KH min");
    expect(html).toContain("KH max");
  });
});
