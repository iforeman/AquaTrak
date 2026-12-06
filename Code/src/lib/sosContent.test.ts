import { describe, it, expect } from "vitest";
import { validateBundle, type Bundle } from "./sos";
import tankJson from "../data/vendor/sos-tank.json";
import axoJson from "../data/vendor/sos-axolotl.json";

const tank = tankJson as unknown as Bundle;
const axo = axoJson as unknown as Bundle;

const CASES: Array<[string, Bundle, number, number]> = [
  ["tank", tank, 14, 29],
  ["axolotl", axo, 8, 14],
];

for (const [name, bundle, questions, results] of CASES) {
  describe(`${name} SOS bundle`, () => {
    it(`has ${questions} questions and ${results} results`, () => {
      expect(Object.keys(bundle.flow).length).toBe(questions);
      expect(Object.keys(bundle.results).length).toBe(results);
    });

    it("passes validateBundle (no broken edges, cycles, or unreachable nodes)", () => {
      expect(validateBundle(bundle)).toEqual([]);
    });

    it("every result has a verdict, steps, and a non-empty guide", () => {
      for (const [slug, r] of Object.entries(bundle.results)) {
        expect(String(r.verdict ?? "").trim(), `result "${slug}" verdict`).toBeTruthy();
        expect(Array.isArray(r.steps) && r.steps.length > 0, `result "${slug}" steps`).toBe(true);
        expect(Array.isArray(r.guide) && r.guide.length > 0, `result "${slug}" guide`).toBe(true);
        for (const section of r.guide ?? []) {
          expect(String(section.heading ?? "").trim(), `result "${slug}" guide heading`).toBeTruthy();
        }
      }
    });

    it("only stamps a reviewNote as a non-empty string when present", () => {
      for (const [slug, r] of Object.entries(bundle.results)) {
        if (r.reviewNote !== undefined) {
          expect(typeof r.reviewNote, `result "${slug}" reviewNote`).toBe("string");
          expect(String(r.reviewNote).trim().length, `result "${slug}" reviewNote`).toBeGreaterThan(0);
        }
      }
    });
  });
}

describe("SOS bundle import details", () => {
  it("decodes HTML entities (no &#x27; left in any text)", () => {
    expect(JSON.stringify(tank)).not.toMatch(/&#|&[a-z]+;/);
    expect(JSON.stringify(axo)).not.toMatch(/&#|&[a-z]+;/);
  });

  it("flags the axolotl salt bath (no concentration) for review", () => {
    expect(axo.results["fungal-infection"]!.reviewNote).toBeTruthy();
  });

  it("does not flag a result whose only dose mention is a Don't", () => {
    expect(tank.results["oxygen-crash-power-loss"]!.reviewNote).toBeUndefined();
  });
});
