import { describe, it, expect } from "vitest";
import { validateBundle, type Bundle } from "./sos";
import algaeJson from "../data/vendor/algae.json";

const algae = algaeJson as unknown as {
  source: string;
  hub: { sections: Array<{ heading: string; paragraphs: string[]; items: string[]; rows: string[][] }> };
  types: Array<{ slug: string; title: string; sections: unknown[] }>;
  tree: Bundle;
};

describe("algae vendor import", () => {
  it("decision tree passes validateBundle (no broken edges, cycles, or unreachable nodes)", () => {
    expect(validateBundle(algae.tree)).toEqual([]);
  });

  it("imports at least 8 algae types", () => {
    expect(algae.types.length).toBeGreaterThanOrEqual(8);
  });

  it("every tree result slug resolves to an imported type (bar the not-sure fallback)", () => {
    const slugs = new Set(algae.types.map((t) => t.slug));
    for (const slug of Object.keys(algae.tree.results)) {
      if (slug === "not-sure") continue;
      expect(slugs.has(slug), `tree result "${slug}" is not an imported type`).toBe(true);
    }
  });

  it("follows the vendor's 9-step first-match-wins tree, with No on the last step reaching not-sure", () => {
    const flow = Object.values(algae.tree.flow);
    expect(flow).toHaveLength(9);
    expect(algae.tree.results["green-water-aquarium"]).toBeTruthy();
    expect(algae.tree.flow.q9!.options.find((o) => o.label === "No")?.result).toBe("not-sure");
    expect(algae.tree.results["not-sure"]!.guide?.length).toBeGreaterThan(0);
  });

  it("is plain text: no entities and no site-nav footer line", () => {
    const text = JSON.stringify(algae);
    expect(text).not.toMatch(/&#|&[a-z]+;/);
    expect(text).not.toContain("All guides ·");
  });
});
