import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TankView, { type TankViewProps } from "./TankView";

describe("TankView (SVG layout)", () => {
  const props: TankViewProps = {
    tank: { width_cm: 100, height_cm: 60 },
    stock: [
      { species: "Neon Tetra", qty: 6, swimZone: "mid", maxSizeCm: 4 },
      { species: "Corydoras", qty: 3, swimZone: "bottom", maxSizeCm: 8 },
    ],
  };

  it("renders the tank to scale as an <svg> with zone bands and labels", () => {
    const html = renderToStaticMarkup(<TankView {...props} />);
    expect(html).toContain("<svg");
    expect(html).toContain("Top"); // zone band
    expect(html).toContain("Middle");
    expect(html).toContain("Bottom");
    expect(html).toContain("Neon Tetra"); // a placed fish, labelled
    expect(html).toContain("Corydoras");
    expect(html).toContain("100 cm");
  });

  it("notes the overflow when more fish are drawn than the cap allows", () => {
    const big: TankViewProps = {
      tank: { width_cm: 120, height_cm: 60 },
      stock: [{ species: "Neon", qty: 35, swimZone: "top", maxSizeCm: 3 }],
    };
    const html = renderToStaticMarkup(<TankView {...big} />);
    expect(html).toContain("+5 more");
    expect(html).toMatch(/fill:var\(--neu-warn\)[^>]*>\+5 more/);
  });

  it("lists a shoal once in the key and draws each fish at its adult length", () => {
    const html = renderToStaticMarkup(<TankView {...props} />);
    const [svgPart, restPart] = html.split("</svg>");
    expect((svgPart!.replace(/<title>.*?<\/title>/g, "").match(/Neon Tetra/g)?.length ?? 0)).toBe(0);
    expect(restPart!.split("<title>").join("").match(/Neon Tetra/g)).toHaveLength(1);
    expect(html).toContain('rx="2"'); // 4 cm neon: half-length radius
  });

  it("moves names to a zone key and pushes the zone labels out into the right gutter", () => {
    const W = 90;
    const H = 40;
    const tanky: TankViewProps = {
      tank: { width_cm: W, height_cm: H },
      stock: [
        { species: "Cardinal", qty: 2, swimZone: "mid", maxSizeCm: 3 },
        { species: "Pleco", qty: 1, swimZone: "bottom", maxSizeCm: 9 },
      ],
    };
    const html = renderToStaticMarkup(<TankView {...tanky} />);
    const svgPart = html.split("</svg>")[0]!;
    const rest = html.split("</svg>").slice(1).join("</svg>");

    const noTitles = svgPart.replace(/<title>[\s\S]*?<\/title>/g, "");
    expect(noTitles).not.toContain("Cardinal");
    expect(noTitles).not.toContain("Pleco");

    expect(rest).toContain("Cardinal");
    expect(rest).toContain("Pleco");

    const m = Math.max(4, Math.max(W, H) * 0.14);
    const top = svgPart.match(/<text[^>]*>Top<\/text>/);
    expect(top).not.toBeNull();
    const xm = top![0].match(/ x="([^"]+)"/);
    expect(xm).not.toBeNull();
    expect(Number(xm![1])).toBeGreaterThan(m + W);
  });
});
