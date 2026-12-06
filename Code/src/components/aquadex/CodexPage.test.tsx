import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { CodexPage } from "./CodexPage";
import { type JumpLink } from "./SpotlightArticle";
import type { Specimen } from "../../lib/aquadex/specimen";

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

const render = (specimen: Specimen | null, jumps: JumpLink[] = [], record?: ReactNode) =>
  renderToStaticMarkup(<CodexPage specimen={specimen} jumps={jumps} record={record} />);

const buttonCount = (html: string) => (html.match(/<button\b/g) ?? []).length;

describe("CodexPage (11-modifications-01)", () => {
  it("draws the title and, with no specimen, the empty notice", () => {
    const html = render(null);
    expect(html).toMatch(/<h2[^>]*>Codex Page<\/h2>/);
    expect(html).toContain("water parameters");
    expect(html).toContain("Choose a species from the list to see its water parameters here.");
    expect(html).not.toContain('aria-label="Water parameter ranges"');
    expect(html).not.toContain("On this page");
  });

  it("draws the gauges and one jump button per link for a specimen", () => {
    const jumps: JumpLink[] = [
      { id: "sec-intro", label: "Introduction" },
      { id: "sec-gh", label: "Set-up" },
      { id: "sec-faq", label: "FAQ" },
    ];
    const html = render(
      spec({ ph: { min: 6.4, max: 7.2 }, tempC: { min: 24, max: 28 } }),
      jumps,
    );
    expect(html).toContain('aria-label="Water parameter ranges"');
    expect(html).toContain("role=\"list\"");
    expect(html).toContain("neu-inset");
    expect(html).toContain("On this page");
    expect(buttonCount(html)).toBe(jumps.length);
    expect(html).toContain("Introduction");
    expect(html).toContain("Set-up");
    expect(html).toContain("FAQ");
  });

  it("offers no water-type tabs for a single-water specimen", () => {
    const html = render(spec({ waterTypes: ["freshwater"] }));
    expect(html).not.toContain('role="tablist"');
  });

  it("offers water-type tabs only for a brackish-and-marine specimen", () => {
    const html = render(spec({ waterTypes: ["brackish", "marine"] }));
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Water type"');
    expect(html).toContain(">Brackish<");
    expect(html).toContain("Seawater (tolerates)");
    expect(html).not.toContain("Brackish (tolerates)");
  });

  it("draws the caller's record slot under 'This record' when given", () => {
    const html = render(spec(), [], "a kept tank record");
    expect(html).toContain("This record");
    expect(html).toContain("a kept tank record");
    expect(render(spec())).not.toContain("This record");
  });
});
