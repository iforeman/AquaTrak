import { describe, it, expect } from "vitest";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as uiStyles.test.ts)
import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import algaeJson from "../data/vendor/algae.json";
import { Algae, AlgaeFigures, type AlgaeImage } from "./Algae";

const types = (algaeJson as unknown as { types: { slug: string; title: string; images?: AlgaeImage[] }[] }).types;
const FREE = /^(CC0|CC BY(-SA)? [234]\.[05]|Public domain)$/;
const publicFile = (src: string) => new URL(`../../public${src}`, import.meta.url);

describe("algae.json images", () => {
  it("every type has at least one photograph", () => {
    expect(types).toHaveLength(11);
    for (const t of types) expect(t.images?.length, t.slug).toBeGreaterThanOrEqual(1);
  });

  it("each photograph is a real WebP in public/algae with alt text, a caption, a credit, a free licence and its source page", () => {
    for (const t of types) {
      for (const im of t.images!) {
        expect(im.src, t.slug).toMatch(/^\/algae\/[a-z0-9-]+\.webp$/);
        const file = publicFile(im.src);
        expect(existsSync(file), im.src).toBe(true);
        const head = String.fromCharCode(...(readFileSync(file) as Uint8Array).subarray(0, 12));
        expect(head.slice(0, 4), im.src).toBe("RIFF");
        expect(head.slice(8, 12), im.src).toBe("WEBP");
        expect(im.alt.length, im.src).toBeGreaterThan(10);
        expect(im.caption.length, im.src).toBeGreaterThan(30);
        expect(im.credit.trim(), im.src).not.toBe("");
        expect(im.license, im.src).toMatch(FREE);
        expect(im.source, im.src).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      }
    }
  });

  it("the multi-picture types show more than one view", () => {
    for (const s of ["blue-green-algae-fish-tank", "cladophora-algae", "hair-algae-aquarium", "staghorn-algae", "diatoms-brown-algae-aquarium"]) {
      expect(types.find((t) => t.slug === s)!.images!.length, s).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("the Algae page", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <Algae />
    </MemoryRouter>,
  );

  it("shows each type's photographs inside its own section, before its first heading", () => {
    for (const t of types) {
      const start = html.indexOf(`id="${t.slug}"`);
      const next = html.indexOf("<section", start + 1);
      const section = html.slice(start, next === -1 ? undefined : next);
      for (const im of t.images!) expect(section, t.slug).toContain(`src="${im.src}"`);
      expect(section.indexOf("<figure"), t.slug).toBeLessThan(section.indexOf("<h3"));
    }
  });

  it("credits each photograph with its licence and a link to Wikimedia Commons", () => {
    const im = types[0]!.images![0]!;
    const h = renderToStaticMarkup(<AlgaeFigures images={[im]} />);
    expect(h).toContain(`alt="${im.alt}"`);
    expect(h).toContain('loading="lazy"');
    expect(h).toContain(`Photo: ${im.credit.replace(/&/g, "&amp;")}`);
    expect(h).toContain(`>${im.license}</a>`);
    expect(h).toContain(`href="${im.source}"`);
    expect(h).toContain(">Wikimedia Commons</a>");
  });
});
