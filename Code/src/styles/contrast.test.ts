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
const token = (id: string, name: string) => {
  const body = css.match(new RegExp(`\\[data-palette="${id}"\\]\\s*\\{([\\s\\S]*?)\\}`))?.[1];
  const m = body?.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token --${name} not found in [data-palette="${id}"]`);
  return m[1]!;
};

describe.each(["aquatrak-light", "aquatrak-dark", "lab-light", "lab-dark", "tidemark-light", "tidemark-dark",
  "drafting-light", "drafting-dark"])(
  "%s palette contrast (rule 3)", (id) => {
    it.each(["neu-text", "neu-text-muted", "neu-accent-ink", "neu-ok", "neu-warn", "neu-bad"])(
      "%s text on surface >= 4.5:1", (t) =>
        expect(ratio(token(id, t), token(id, "neu-surface"))).toBeGreaterThanOrEqual(4.5));
    it("accent (icons, outlines, focus) >= 3:1 non-text", () =>
      expect(ratio(token(id, "neu-accent"), token(id, "neu-surface"))).toBeGreaterThanOrEqual(3));
  });

it("white on the AquaTrak light primary button >= 4.5:1", () =>
  expect(ratio("#ffffff", token("aquatrak-light", "neu-accent-ink"))).toBeGreaterThanOrEqual(4.5));
