import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SpotlightArticle, jumpLinks, decodeEntities, type JumpLink } from "./SpotlightArticle";
import type { Specimen } from "../../lib/aquadex/specimen";
import type { SpeciesPage } from "../../lib/catalog";

function spec(p: Partial<Specimen> = {}): Specimen {
  return {
    slug: "x",
    category: "fish",
    origin: "catalogue",
    name: "X",
    binomial: "genus species",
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

const labels = (ls: JumpLink[]) => ls.map((l) => l.label);
const ids = (ls: JumpLink[]) => ls.map((l) => l.id);

describe("jumpLinks — a plant", () => {
  it("offers only the Profile & Care Guide, then extras", () => {
    const ls = jumpLinks(
      spec({ category: "plant", placement: "Foreground", co2: true }),
      undefined,
      [{ id: "sec-tank", label: "Tank" }],
    );
    expect(ids(ls)).toEqual(["sec-guide", "sec-tank"]);
    expect(labels(ls)).toEqual(["Profile & Care Guide", "Tank"]);
  });
});

describe("jumpLinks — an invertebrate with texts", () => {
  it("lists an introduction then each of its text sections, then extras", () => {
    const ls = jumpLinks(
      spec({
        category: "invertebrate",
        texts: [
          { id: "sec-overview", title: "Overview", body: "a" },
          { id: "sec-diet", title: "Diet & Feeding", body: "b" },
        ],
      }),
      undefined,
      [{ id: "sec-tank", label: "Tank" }],
    );
    expect(ids(ls)).toEqual(["sec-intro", "sec-overview", "sec-diet", "sec-tank"]);
    expect(labels(ls)).toEqual([
      "Introduction",
      "Overview",
      "Diet & Feeding",
      "Tank",
    ]);
  });

  it("omits the FAQ for an invertebrate with no guide", () => {
    const ls = jumpLinks(spec({ category: "invertebrate", texts: [{ id: "sec-diet", title: "Diet & Feeding", body: "b" }] }));
    expect(ids(ls)).toEqual(["sec-intro", "sec-diet"]);
  });
});

describe("jumpLinks — a fish with a guide", () => {
  it("lists an introduction, each guide section, the FAQ, then extras", () => {
    const guide: SpeciesPage = {
      sections: [
        { heading: "Natural history", paragraphs: ["p"], items: [] },
        { heading: "Diet", paragraphs: [], items: ["feed"] },
      ],
      faq: [{ q: "Q?", a: "A." }],
    };
    const ls = jumpLinks(spec({ category: "fish" }), guide, [
      { id: "sec-tank", label: "Tank" },
    ]);
    expect(ids(ls)).toEqual(["sec-intro", "sec-g0", "sec-g1", "sec-faq", "sec-tank"]);
    expect(labels(ls)).toEqual([
      "Introduction",
      "Natural history",
      "Diet",
      "FAQ",
      "Tank",
    ]);
  });

  it("drops the FAQ when the guide carries none", () => {
    const guide: SpeciesPage = {
      sections: [{ heading: "Care", paragraphs: ["p"], items: [] }],
      faq: [],
    };
    const ls = jumpLinks(spec({ category: "fish" }), guide);
    expect(ids(ls)).toEqual(["sec-intro", "sec-g0"]);
  });
});

describe("decodeEntities", () => {
  it("turns &amp; into &", () => {
    expect(decodeEntities("&amp;")).toBe("&");
  });
  it("passes untouched text through unchanged", () => {
    expect(decodeEntities("plain")).toBe("plain");
  });
});

describe("SpotlightArticle render", () => {
  it("draws a plant's profile as a definition list under profile & care guide", () => {
    const html = renderToStaticMarkup(
      <SpotlightArticle specimen={spec({ category: "plant", placement: "Foreground", co2: true, ph: { min: 6.4, max: 7.2 }, tempC: { min: 22, max: 26 } })} />,
    );
    expect(html).toContain('id="sec-guide"');
    expect(html).toContain("Profile &amp; Care Guide");
    expect(labels(jumpLinks(spec({ category: "plant" })))).toEqual(["Profile & Care Guide"]);
    expect(html).toContain("Placement");
    expect(html).toContain("Needed");
    expect(html).toContain("<dl");
  });

  it("draws an invertebrate's text sections, splitting bullets into a list", () => {
    const html = renderToStaticMarkup(
      <SpotlightArticle
        specimen={spec({
          category: "invertebrate",
          texts: [{ id: "sec-diet", title: "Diet & Feeding", body: "Prose here\n\n- pellets\n- flakes" }],
        })}
      />,
    );
    expect(html).toContain('id="sec-intro"');
    expect(html).toContain('id="sec-diet"');
    expect(html).toContain("Prose here");
    expect(html).toContain("<li");
    expect(html).toContain("pellets");
  });

  it("draws a fish's guide sections and FAQ, with a divider between them", () => {
    const guide: SpeciesPage = {
      sections: [{ heading: "Care", paragraphs: ["a para"], items: [] }],
      faq: [{ q: "Q?", a: "A." }],
    };
    const html = renderToStaticMarkup(
      <SpotlightArticle specimen={spec({ category: "fish" })} guide={guide}>
        <div data-testid="tank" />
      </SpotlightArticle>,
    );
    expect(html).toContain('aria-labelledby="sec-intro"');
    expect(html).toContain('id="sec-g0"');
    expect(html).toContain('id="sec-faq"');
    expect(html).toContain('<hr');
  });
});
