import { describe, it, expect } from "vitest";
import screenSrc from "../../screens/Aquadex.tsx?raw";
import facetSrc from "./FacetFilters.tsx?raw";
import indexSrc from "./SpecimenIndex.tsx?raw";

describe("dense Aquadex (37-dense-01)", () => {
  it("has no filter column", () => {
    expect(screenSrc).not.toContain("15rem_minmax(0,1fr)");
    expect(screenSrc).toMatch(/aria-label="Specimen index"/);
    expect(screenSrc).toMatch(/aria-label="Codex page"/);
  });

  it("each facet group is a multi-select dropdown in the filter bar", () => {
    expect(facetSrc).toContain("<FilterMenu");
    expect(facetSrc).toContain("emptyMeansAll");
    expect(facetSrc).not.toContain("<fieldset");
    expect(facetSrc + indexSrc + screenSrc).toContain("<FilterToolbar");
  });

  it("keeps both name searches, the water ranges, the tank fit and Reset", () => {
    for (const s of ['id="common-name"', 'id="scientific-name"']) expect(indexSrc).toContain(s);
    for (const s of ['id="aquadex-ph"', 'id="aquadex-temp"', 'id="aquadex-fits-tank"', 'aria-label="Reset filters"', "toggleFacet("]) {
      expect(facetSrc).toContain(s);
    }
  });
});
