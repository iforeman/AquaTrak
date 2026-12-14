import { describe, it, expect } from "vitest";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as testdb.ts)
import { readFileSync } from "node:fs";
const css: string = readFileSync(new URL("../index.css", import.meta.url), "utf8");

const lum = (hex: string) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const block = (sel: string) => {
  const m = css.match(new RegExp(`\\[${sel}\\]\\s*\\{([\\s\\S]*?)\\}`));
  if (!m) throw new Error(`[${sel}] block not found in index.css`);
  return m[1]!;
};
const tok = (body: string, name: string) => {
  const m = body.match(new RegExp(`--neu-${name}\\s*:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`--neu-${name} not found in block`);
  return m[1]!;
};
const tokOpt = (body: string, name: string): string | undefined =>
  body.match(new RegExp(`--neu-${name}\\s*:\\s*(#[0-9a-fA-F]{6})`))?.[1];

const PALETTES = ["aquatrak-light", "aquatrak-dark", "lab-light", "lab-dark", "tidemark-light", "tidemark-dark",
  "drafting-light", "drafting-dark"];
it("checks exactly the eight palettes", () =>
  expect([...css.matchAll(/\[data-palette="([\w-]+)"\] \{/g)].map((m) => m[1])).toEqual(PALETTES));

describe("palette contrast (T70)", () => {
  it.each(PALETTES)("%s: text on every background >= 4.5:1", (id) => {
    const body = block(`data-palette="${id}"`);
    const backgrounds = [tok(body, "surface"), ...(tokOpt(body, "card") ? [tok(body, "card")] : [])];
    for (const bg of backgrounds) {
      for (const t of ["text", "text-muted", "accent-ink", "ok", "warn", "bad"]) {
        expect(ratio(tok(body, t), bg), `${t} on ${bg} in ${id}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  const ACCENT_TINT = 0.12, TEXT_TINT = 0.08;
  const mix = (a: string, b: string, t: number) => "#" + [1, 3, 5].map((i) =>
    Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
      .toString(16).padStart(2, "0")).join("");
  it.each(PALETTES)("%s: text >= 4.5:1 on the most tinted card a style may paint", (id) => {
    const body = block(`data-palette="${id}"`);
    const surface = tok(body, "surface"), card = tokOpt(body, "card");
    const bases = [surface, ...(card ? [card, mix(card, surface, 0.25)] : [])];
    for (const b of bases) {
      for (const bg of [mix(b, tok(body, "accent"), ACCENT_TINT), mix(b, tok(body, "text"), TEXT_TINT)]) {
        for (const t of ["text", "text-muted", "accent-ink", "ok", "warn", "bad"]) {
          expect(ratio(tok(body, t), bg), `${t} on tinted ${bg} in ${id}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
  it.each(PALETTES)("%s: accent >= 3:1 on surface", (id) => {
    const body = block(`data-palette="${id}"`);
    expect(ratio(tok(body, "accent"), tok(body, "surface")), `accent on surface in ${id}`).toBeGreaterThanOrEqual(3);
  });
  it.each(PALETTES)("%s: on-accent >= 4.5:1 on accent-ink", (id) => {
    const body = block(`data-palette="${id}"`);
    expect(ratio(tok(body, "on-accent"), tok(body, "accent-ink")), `on-accent on accent-ink in ${id}`).toBeGreaterThanOrEqual(4.5);
  });

  it.each(PALETTES)("%s: warn and bad are distinct", (id) => {
    const body = block(`data-palette="${id}"`);
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const w = rgb(tok(body, "warn"));
    const dist = Math.hypot(...rgb(tok(body, "bad")).map((c, i) => c - w[i]!));
    expect(dist, `warn vs bad in ${id}`).toBeGreaterThanOrEqual(30);
  });
  it("focus ring and checked toggle thumb use accent-ink", () => {
    expect(css).toMatch(/:focus-visible\s*\{[^}]*solid var\(--neu-accent-ink\)/);
    expect(css).toMatch(/&:checked::after\s*\{[^}]*background: var\(--neu-accent-ink\)/);
  });

  it.each(["aquatrak", "lab", "tidemark", "drafting"])('data-style="%s" defines --neu-raised and --neu-radius', (id) => {
    const body = block(`data-style="${id}"`);
    expect(body, `--neu-raised in data-style="${id}"`).toMatch(/--neu-raised\s*:/);
    expect(body, `--neu-radius in data-style="${id}"`).toMatch(/--neu-radius\s*:/);
  });
});
