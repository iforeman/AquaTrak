import { describe, it, expect } from "vitest";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as testdb.ts)
import { readFileSync } from "node:fs";
const css: string = readFileSync(new URL("../index.css", import.meta.url), "utf8");

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
const mix = (a: string, b: string, t: number) => "#" + [1, 3, 5].map((i) =>
  Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
    .toString(16).padStart(2, "0")).join("");
const block = (sel: string) => {
  const m = css.match(new RegExp(`\\[${sel}\\]\\s*\\{([\\s\\S]*?)\\}`));
  if (!m) throw new Error(`[${sel}] block not found in index.css`);
  return m[1]!;
};
const tok = (body: string, name: string) => {
  const m = body.match(new RegExp(`--neu-${name}\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!m) throw new Error(`--neu-${name} not found`);
  return m[1]!;
};

const IDS = ["aquatrak-light", "aquatrak-dark", "lab-light", "lab-dark", "tidemark-light", "tidemark-dark",
  "drafting-light", "drafting-dark"] as const;
const STYLE_IDS = ["aquatrak", "lab", "tidemark", "drafting"] as const;

describe("AquaTrak palettes (T144)", () => {
  it.each(IDS)("%s sets every colour token, a card and the sidebar", (id) => {
    const body = block(`data-palette="${id}"`);
    for (const t of ["surface", "card", "shadow", "highlight", "accent", "accent-ink", "accent-2", "text",
      "text-muted", "ok", "warn", "bad", "on-accent", "nav-bg", "on-nav", "nav-active", "on-nav-active"]) {
      expect(tok(body, t), `${t} in ${id}`).toMatch(/^#/);
    }
  });

  it.each(STYLE_IDS)("%s: light is light and dark is dark", (style) => {
    expect(lum(tok(block(`data-palette="${style}-light"`), "surface"))).toBeGreaterThan(0.8);
    expect(lum(tok(block(`data-palette="${style}-dark"`), "surface"))).toBeLessThan(0.02);
  });

  it.each(IDS)("%s: text reads on the page, on cards and on the most tinted card", (id) => {
    const b = block(`data-palette="${id}"`);
    const surface = tok(b, "surface"), card = tok(b, "card");
    for (const base of [surface, card, mix(card, surface, 0.25)]) {
      for (const bg of [base, mix(base, tok(b, "accent"), 0.12), mix(base, tok(b, "text"), 0.08)]) {
        for (const t of ["text", "text-muted", "accent-ink", "ok", "warn", "bad"]) {
          expect(ratio(tok(b, t), bg), `${t} on ${bg} in ${id}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
    expect(ratio(tok(b, "accent"), surface)).toBeGreaterThanOrEqual(3);
    expect(ratio(tok(b, "on-accent"), tok(b, "accent-ink"))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(IDS)("%s: the sidebar reads, hovered or active", (id) => {
    const b = block(`data-palette="${id}"`);
    const nav = tok(b, "nav-bg"), on = tok(b, "on-nav");
    expect(ratio(on, nav)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(on, mix(nav, on, 0.1)), "hover tint").toBeGreaterThanOrEqual(4.5);
    expect(ratio(tok(b, "on-nav-active"), tok(b, "nav-active"))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tok(b, "nav-active"), nav), "active item stands out").toBeGreaterThanOrEqual(3);
  });
});

describe("sidebar tokens and the aquatrak style (T144, T151)", () => {
  it("[data-app-nav] takes the sidebar colours", () => {
    expect(css).toMatch(/\[data-app-nav\]\s*\{\s*background: var\(--neu-nav-bg\); color: var\(--neu-on-nav\); \}/);
  });

  it("the aquatrak style keeps its 12px radius", () => {
    expect(block('data-style="aquatrak"')).toMatch(/--neu-radius:12px;/);
  });

  it.each(STYLE_IDS)("the %s style is shape only: a thin card border, no palette colour", (id) => {
    const body = block(`data-style="${id}"`);
    expect(body).toMatch(id === "drafting" ? /--neu-border:1\.5px solid var\(--neu-edge\);/ : /--neu-border:1px solid/);
    expect(body).not.toMatch(/--neu-(surface|card(?!-pad)|accent|text|ok|warn|bad|nav)[\w-]*\s*:/);
    for (const hex of body.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) expect(hex).toMatch(/^#0{6}[0-9a-fA-F]{2}$/);
  });

  it(":root is AquaTrak light with the AquaTrak shape, and dark comes after light", () => {
    expect(css).toContain(':root,\n[data-palette="aquatrak-light"] {');
    expect(css).toContain(':root,\n[data-style="aquatrak"] {');
    expect(css.indexOf('[data-palette="aquatrak-light"] {')).toBeLessThan(css.indexOf('[data-palette="aquatrak-dark"] {'));
  });
});
