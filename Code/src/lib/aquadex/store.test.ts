import { describe, it, expect, beforeEach } from "vitest";
import { useAquadexStore } from "./store";
import { NO_FACETS } from "./indexFilter";

describe("aquadex store", () => {
  beforeEach(() => {
    useAquadexStore.setState(useAquadexStore.getInitialState());
  });

  it("starts at the idle index state", () => {
    const s = useAquadexStore.getState();
    expect(s.filter).toBe("all");
    expect(s.nameQuery).toBe("");
    expect(s.sciQuery).toBe("");
    expect(s.facets).toEqual(NO_FACETS);
    expect(s.fitsTankId).toBeNull();
    expect(s.flipped).toBe(false);
    expect(s.showFilters).toBe(true);
  });

  it("toggleFacet adds a value, then removing the same value clears it", () => {
    const s = useAquadexStore.getState();

    expect(s.facets.waterTypes).toEqual([]);

    s.toggleFacet("waterTypes", "freshwater");
    expect(useAquadexStore.getState().facets.waterTypes).toEqual(["freshwater"]);

    s.toggleFacet("waterTypes", "marine");
    expect(useAquadexStore.getState().facets.waterTypes).toEqual([
      "freshwater",
      "marine",
    ]);
    expect(useAquadexStore.getState().facets.categories).toEqual([]);

    s.toggleFacet("waterTypes", "freshwater");
    expect(useAquadexStore.getState().facets.waterTypes).toEqual(["marine"]);

    s.toggleFacet("waterTypes", "freshwater");
    expect(useAquadexStore.getState().facets.waterTypes).toEqual([
      "marine",
      "freshwater",
    ]);
  });

  it("setRange narrows a slider and resetFacets restores NO_FACETS and clears the tank", () => {
    const s = useAquadexStore.getState();

    s.setFitsTankId("tank-1");
    s.setRange("phRange", [6, 7.5]);
    expect(useAquadexStore.getState().facets.phRange).toEqual([6, 7.5]);
    expect(useAquadexStore.getState().fitsTankId).toBe("tank-1");

    s.resetFacets();

    const after = useAquadexStore.getState();
    expect(after.facets).toEqual(NO_FACETS);
    expect(after.fitsTankId).toBeNull();
  });

  it("resetFacets does not touch the text queries or the Kingdom tab", () => {
    const s = useAquadexStore.getState();
    s.setFilter("fish");
    s.setNameQuery("angelfish");
    s.setSciQuery("Pterophyllum");
    s.setRange("tempRange", [22, 25]);
    s.resetFacets();
    const after = useAquadexStore.getState();
    expect(after.filter).toBe("fish");
    expect(after.nameQuery).toBe("angelfish");
    expect(after.sciQuery).toBe("Pterophyllum");
  });

  it("setFlipped toggles the spotlight card and stays put until toggled again", () => {
    expect(useAquadexStore.getState().flipped).toBe(false);

    useAquadexStore.getState().setFlipped(true);
    expect(useAquadexStore.getState().flipped).toBe(true);

    useAquadexStore.getState().setFlipped(false);
    expect(useAquadexStore.getState().flipped).toBe(false);
  });

  it("setShowFilters and setFitsTankId update their fields", () => {
    const s = useAquadexStore.getState();
    s.setShowFilters(false);
    expect(useAquadexStore.getState().showFilters).toBe(false);

    s.setFitsTankId("tank-42");
    expect(useAquadexStore.getState().fitsTankId).toBe("tank-42");
  });
});
