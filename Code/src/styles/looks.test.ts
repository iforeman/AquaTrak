import { describe, it, expect } from "vitest";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as testdb.ts)
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const css: string = read("../index.css");
const pkg = JSON.parse(read("../../package.json"));

const STYLE_IDS = ["aquatrak", "lab", "tidemark", "drafting"];
const PALETTE_IDS = ["aquatrak-light", "aquatrak-dark", "lab-light", "lab-dark", "tidemark-light", "tidemark-dark",
  "drafting-light", "drafting-dark"];
const ACCENTS = ["periwinkle", "mint", "lime", "amber"];

const GONE_STYLES = ["neu", "clay", "hybrid", "ipados", "brutal", "hud", "m3", "skeu", "fluent", "glass", "flat",
  "aero", "bento"];
const GONE_PALETTES = ["classic", "clear", "lagoon", "marine", "trench", "kelp", "clay-reef", "clay-aquascape",
  "clay-night", "clay-pastel", "clay-estuary", "reef-light", "reef-dark", "ocean-light", "ocean-dark",
  "planted-light", "planted-dark", "sand-light", "sand-dark"];

const src = import.meta.glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const app = Object.entries(src).filter(([p]) => !/\.test\.tsx?$/.test(p) && !p.startsWith("/src/vendor/"));

describe("index.css has exactly the four looks (T275, T280)", () => {
  it("four style blocks and eight palette blocks", () => {
    expect([...css.matchAll(/\[data-style="([\w-]+)"\] \{/g)].map((m) => m[1])).toEqual(STYLE_IDS);
    expect([...css.matchAll(/\[data-palette="([\w-]+)"\] \{/g)].map((m) => m[1])).toEqual(PALETTE_IDS);
  });

  it.each(ACCENTS)("accent %s has a block", (id) => expect(css).toContain(`[data-accent="${id}"] {`));
  it.each(GONE_STYLES)("style %s is gone", (id) => expect(css).not.toContain(`[data-style="${id}"]`));
  it.each(GONE_PALETTES)("palette %s is gone", (id) => expect(css).not.toContain(`[data-palette="${id}"]`));

  it("no preview reset, no .dark block, no .dark variant", () => {
    expect(css).not.toMatch(/--neu-border: initial/);
    expect(css).not.toMatch(/^\.dark \{/m);
    expect(css).not.toContain(".dark *");
    expect(css).toContain('@custom-variant dark (&:is([data-palette="aquatrak-dark"] *, [data-palette="lab-dark"] *, [data-palette="tidemark-dark"] *, [data-palette="drafting-dark"] *));');
  });

  it(":root keeps no colour or shape of its own; the AquaTrak blocks carry them", () => {
    const root = css.match(/\n:root \{([\s\S]*?)\n\}/)![1];
    expect(root).not.toMatch(/--neu-(surface|card|shadow|highlight|accent|accent-ink|text|text-muted|ok|warn|bad|on-accent|nav-bg|on-nav|nav-active|on-nav-active|raised|pressed|raised-sm|pressed-sm|radius|radius-sm|radius-lg)\s*:/);
    expect(css).toContain(':root,\n[data-palette="aquatrak-light"] {');
    expect(css).toContain(':root,\n[data-style="aquatrak"] {');
  });

  it("the old neumorphism blue and the Nunito font are gone; Inter is the default font stack", () => {
    expect(css.toLowerCase()).not.toContain("#5b7cfa");
    expect(css).not.toContain("#3d5be0");
    expect(css).not.toMatch(/nunito/i);
    expect(css).toMatch(/--font-sans: var\(--neu-font, 'Inter Variable', Inter, ui-sans-serif/);
    expect(css).toMatch(/:root,\n\[data-style="aquatrak"\] \{\n  --neu-font:'Inter Variable'/);
  });
});

describe("font package (T151)", () => {
  it("@fontsource-variable/nunito-sans is not a dependency", () => {
    expect(pkg.dependencies ?? {}).not.toHaveProperty("@fontsource-variable/nunito-sans");
    expect(pkg.devDependencies ?? {}).not.toHaveProperty("@fontsource-variable/nunito-sans");
  });
});

describe("app source (T151)", () => {
  it("no app source sets or names another style or palette", () => {
    const offenders = app.flatMap(([path, text]) => [
      ...[...text.matchAll(/data-(?:style|palette)="([\w-]+)"/g)].map((m) => m[1]!).filter((id) => !/^(aquatrak|lab|tidemark|drafting)/.test(id)),
      ...(/#5b7cfa|%235b7cfa/i.test(text) ? ["#5b7cfa"] : []),
      ...(/upgradeAppearanceOnce|ui-style-samples/.test(text) ? ["old look code"] : []),
    ].map((why) => `${path}: ${why}`));
    expect(offenders).toEqual([]);
  });

  it("the Care select chevron is AquaTrak teal", () => {
    expect(src["/src/screens/Care.tsx"]).toContain("stroke=%27%2317876f%27");
  });
});
