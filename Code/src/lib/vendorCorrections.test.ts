import { describe, it, expect } from "vitest";
import fish from "../data/vendor/fish.json";
import pages from "../data/vendor/speciesPages.json";
import sos from "../data/vendor/sos-tank.json";
import algae from "../data/vendor/algae.json";
import { applyCorrections } from "../../scripts/vendor-corrections.mjs";
import { CYCLE_STAGES, nextStep } from "./cycle";
import { checkerVerdict } from "./compatChecker";

const text = (v: unknown) => JSON.stringify(v);
const species = (name: string) => (fish as { species: string }[]).find((f) => f.species === name)!;

describe("vendor corrections (CU Aquatics research)", () => {
  it("keeps rainbow and red-tailed black sharks singly", () => {
    for (const name of ["Rainbow Shark", "Red-tailed Black Shark"]) {
      expect(species(name)).toMatchObject({ minGroupSize: 1, maxGroupSize: 1 });
    }
    const p = pages as Record<string, unknown>;
    expect(text([p["rainbow-shark"], p["red-tailed-black-shark"]])).not.toMatch(/at least 6|fewer than 6|shoaling species/);
    const v = checkerVerdict(species("Rainbow Shark") as never, species("Tiger Barb") as never);
    expect(v.notes.some((n) => n.title === "Rainbow Shark is a solitary fish")).toBe(true);
  });

  it("sends fish antibiotics to a vet and drops routine salt for mollies", () => {
    expect(text([sos, algae])).not.toMatch(/Maracyn|vet-minded/);
    expect(text(sos)).toMatch(/aquatic vet promptly/);
    expect(text([fish, pages])).not.toMatch(/add aquarium salt for best health/);
  });

  it("acclimatises posted fish without a long drip, and never cycles with fish", () => {
    expect(text(sos)).toMatch(/after long transit/);
    expect(text(CYCLE_STAGES.map(nextStep))).not.toMatch(/hardy fish/);
  });

  it("is safe to apply again to corrected data", () => {
    const copy = JSON.parse(text(sos));
    expect(applyCorrections("sos-tank.json", copy)).toEqual(sos);
  });
});
