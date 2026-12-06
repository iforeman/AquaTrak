import { describe, it, expect, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import FlipCard, { CardBack, statsFor } from "./FlipCard";
import { useAquadexStore } from "../../lib/aquadex/store";
import { formatLength, formatTemp } from "../../lib/units";
import { Specimen } from "../../lib/aquadex/specimen";

function spec(p: Partial<Specimen> = {}): Specimen {
  return {
    slug: "x",
    category: "fish",
    origin: "catalogue",
    name: "X",
    binomial: "x y",
    family: null,
    order: null,
    waterTypes: ["freshwater"],
    maxSizeCm: null,
    groupMin: null,
    minTankL: null,
    diet: null,
    temperamentLabel: null,
    easeLabel: null,
    careStars: null,
    temperamentStars: null,
    placement: null,
    co2: null,
    lighting: null,
    growthRate: null,
    personality: [],
    careTips: [],
    ph: null,
    tempC: null,
    gh: null,
    kh: null,
    sg: null,
    habitat: null,
    appearance: null,
    otherNames: [],
    texts: [],
    ...p,
  };
}

const client = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("statsFor — fish & invertebrates", () => {
  const cmC = { length: "cm" as const, temp: "C" as const, volume: "L" as const };

  it("gives Size / Group / Temp in centimetres and celsius", () => {
    const s = spec({ maxSizeCm: 10, groupMin: 6, tempC: { min: 24, max: 28 } });
    expect(statsFor(s, cmC)).toEqual([
      ["Size", formatLength(10, "cm")],
      ["Group", "6+"],
      ["Temp", `${formatTemp(24, "C")}–${formatTemp(28, "C")}`],
    ]);
  });

  it("reads an inch + fahrenheit size/temperature when the units change", () => {
    const s = spec({ maxSizeCm: 10, groupMin: 6, tempC: { min: 24, max: 28 } });
    expect(statsFor(s, { length: "in", temp: "F", volume: "L" })).toEqual([
      ["Size", formatLength(10, "in")],
      ["Group", "6+"],
      ["Temp", `${formatTemp(24, "F")}–${formatTemp(28, "F")}`],
    ]);
  });

  it("reads a group of 1 and a null group as '—', and a null temperature as '—'", () => {
    expect(statsFor(spec({ groupMin: 1 }), cmC)[1]).toEqual(["Group", "—"]);
    expect(statsFor(spec({ groupMin: null, tempC: null }), cmC)).toEqual([
      ["Size", "—"],
      ["Group", "—"],
      ["Temp", "—"],
    ]);
  });
});

describe("statsFor — plants", () => {
  const cmC = { length: "cm" as const, temp: "C" as const, volume: "L" as const };

  it("gives Height / Growth / Light", () => {
    const s = spec({ category: "plant", maxSizeCm: 30, growthRate: "Fast", lighting: "Moderate" });
    expect(statsFor(s, cmC)).toEqual([
      ["Height", formatLength(30, "cm")],
      ["Growth", "Fast"],
      ["Light", "Moderate"],
    ]);
  });

  it("reads an unknown plant as all dashes", () => {
    expect(statsFor(spec({ category: "plant" }), cmC)).toEqual([
      ["Height", "—"],
      ["Growth", "—"],
      ["Light", "—"],
    ]);
  });
});

describe("the button swaps the faces", () => {
  beforeEach(() => useAquadexStore.getState().setFlipped(false));

  it("renders the front face and a '▸ Turn the page' button when not flipped", () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client()}>
        <FlipCard specimen={spec()} />
      </QueryClientProvider>,
    );
    expect(html).toContain("▸ Turn the page");
    expect(html).not.toContain("▸ Turn to portrait");
    expect(html).toContain('aria-label="Care"'); // the Diet / Temperament / Care strip
    expect(html).toContain("Care Tips");
    expect(html).not.toContain("Taxonomy");
    expect(html).not.toContain("Appearance");
    expect(html).not.toContain("not recorded");
  });

  it("selects the back face when the store flag flips", () => {
    useAquadexStore.getState().setFlipped(true);
    expect(useAquadexStore.getState().flipped).toBe(true);

    const back = renderToStaticMarkup(<CardBack specimen={spec()} />);
    expect(back).toContain("Taxonomy");
    expect(back).toContain("Appearance");
    expect(back).toContain("Habitat");
    expect(back).toContain("not recorded"); // taxonomy is blank here
    expect(back).not.toContain('aria-label="Care"');
    expect(back).not.toContain("Care Tips");
  });
});
