import { describe, it, expect } from "vitest";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as aquatrakPalette.test.ts)
import { readFileSync } from "node:fs";
import { TREND_PARAMS } from "../components/WaterTrends";

const css: string = readFileSync(new URL("../index.css", import.meta.url), "utf8");

const block = (sel: string) => { const i = css.indexOf(`${sel} {`); return css.slice(i, css.indexOf("}", i)); };
const tok = (b: string, name: string) => (b.match(new RegExp(`--${name}:(#[0-9a-f]{6});`)) || [])[1];
const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16))); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

describe("water parameter colours", () => {
  for (const sel of [':root,\n[data-palette="aquatrak-light"]', '[data-palette="aquatrak-dark"]']) {
    it(`${sel.split("\n").pop()}: one distinct, readable colour per parameter`, () => {
      const b = block(sel); const card = tok(b, "neu-card")!;
      const colours = [...TREND_PARAMS, "chlorine"].map((p) => tok(b, `param-${p}`));
      expect(colours.every(Boolean)).toBe(true);
      expect(new Set(colours).size).toBe(colours.length);
      for (const c of colours) expect(ratio(c!, card)).toBeGreaterThanOrEqual(3);
    });
  }
});
