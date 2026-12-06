import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CompatMatrix, { stockedSpecies } from "./CompatMatrix";
import { fishCatalog, type FishSpecies } from "../lib/catalog";
import stockSrc from "../screens/Stock.tsx?raw";

const fish = (name: string) =>
  ({
    name, maxSizeCm: 4, tempMinC: 22, tempMaxC: 26, phMin: 6.5, phMax: 7.5,
    temperament: "peaceful", isPredator: false, isFinNipper: false,
  }) as FishSpecies;

describe("stockedSpecies", () => {
  const catalog = [fish("Neon"), fish("Guppy"), fish("Pleco"), fish("Molly")];

  it("keeps only the stocked species, in stock order", () => {
    const out = stockedSpecies(catalog, [{ fish_id: "Pleco" }, { fish_id: "Neon" }]);
    expect(out.map((s) => s.name)).toEqual(["Pleco", "Neon"]);
  });

  it("lists a species once and skips names not in the catalogue", () => {
    const out = stockedSpecies(catalog, [{ fish_id: "Neon" }, { fish_id: "Neon" }, { fish_id: "Gone" }]);
    expect(out.map((s) => s.name)).toEqual(["Neon"]);
  });

  it("is empty for an empty tank", () => {
    expect(stockedSpecies(catalog, [])).toEqual([]);
  });
});

describe("CompatMatrix size", () => {
  it("asks for two species instead of drawing an empty grid", () => {
    const html = renderToStaticMarkup(<CompatMatrix species={[fish("Neon")]} />);
    expect(html).not.toContain("<table");
    expect(html).toContain("Add two or more species");
  });

  it("draws one row per stocked species from the real catalogue", async () => {
    const catalog = await fishCatalog();
    expect(catalog.length).toBeGreaterThan(500); // the catalogue that used to be drawn whole
    const stock = catalog.slice(0, 3).map((s) => ({ fish_id: s.name, qty: 2 }));
    const html = renderToStaticMarkup(
      <CompatMatrix species={stockedSpecies(catalog, stock)} stockItems={stock} />,
    );
    expect(html.match(/<tr>/g)?.length).toBe(1 + 3); // header + three species
  });

  it("draws a busy tank (30 species) as one row per species plus the header", async () => {
    const catalog = await fishCatalog();
    const stock = catalog.slice(0, 30).map((s) => ({ fish_id: s.name, qty: 1 }));
    const html = renderToStaticMarkup(<CompatMatrix species={stockedSpecies(catalog, stock)} stockItems={stock} />);
    expect(html.match(/<tr>/g)?.length).toBe(1 + 30);
  });
});

describe("Stock screen wiring", () => {
  it("passes only the stocked species to the matrix", () => {
    expect(stockSrc).toContain("species={stockedSpecies(speciesList, stockItems)}");
    expect(stockSrc).not.toContain("species={speciesList}");
  });
});
