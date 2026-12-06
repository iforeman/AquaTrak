import { describe, it, expect } from "vitest";
import { placeByVariety } from "../../../scripts/import-local-photos.mjs";

const img = (file: string, ...slugs: string[]) => ({ file, app: slugs.map((slug) => ({ slug })) });

describe("placeByVariety", () => {
  it("keeps a single match, an exact variety, or the one species name inside the variety; drops the rest", () => {
    expect(placeByVariety([
      img("species/x__neon-tetra__1.webp", "neon-tetra"),
      img("species/m-ramirezi__electric-blue-ram__1.webp", "blue-ram", "electric-blue-ram", "german-blue-ram"),
      img("species/p-scalare__zebra-angel-fish__1.webp", "angelfish", "koi-angelfish", "black-angelfish"),
      img("species/t-sp__black-spotted-rabbit-snail__1.webp", "gold-rabbit-snail", "white-spotted-rabbit-snail"),
      img("species/y__z__1.webp"),
    ]).map((i) => [i.file.split("__")[1], i.app.map((a) => a.slug)])).toEqual([
      ["neon-tetra", ["neon-tetra"]],
      ["electric-blue-ram", ["electric-blue-ram"]],
      ["zebra-angel-fish", ["angelfish"]],
    ]);
  });
});
