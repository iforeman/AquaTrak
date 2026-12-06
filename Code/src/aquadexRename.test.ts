import { describe, it, expect } from "vitest";
import appSrc from "./App.tsx?raw";
import moduleBarSrc from "./components/ModuleBar.tsx?raw";
import checkWidthsSrc from "../scripts/check-widths.mjs?raw";

const NO_SPECIES_LINK = /["'`]\/species(\/|["'`])/;

const rawFiles = [
  ["App.tsx", appSrc],
  ["ModuleBar.tsx", moduleBarSrc],
  ["check-widths.mjs", checkWidthsSrc],
];

describe("Aquadex rename (mod 11 · 01)", () => {
  it("routes and links through /aquadex, never a /species route", () => {
    for (const [name, src] of rawFiles) {
      expect(src, name).toContain("/aquadex");
      expect(src, name).not.toMatch(NO_SPECIES_LINK);
    }
  });

  it("leaves no Species screens or speciesFilter modules behind", () => {
    expect(Object.keys(import.meta.glob("./screens/Species*.tsx"))).toHaveLength(0);
    expect(Object.keys(import.meta.glob("./lib/speciesFilter*"))).toHaveLength(0);
  });
});
