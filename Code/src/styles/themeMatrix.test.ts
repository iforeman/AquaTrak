import { describe, it, expect, vi, afterEach } from "vitest";
import { applyAppearance, loadAppearance, saveAppearance, type Mode } from "../lib/appearance";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as testdb.ts)
import { readFileSync } from "node:fs";
const css: string = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const html: string = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

class FakeStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}
const fakeRoot = () => ({ dataset: {}, style: {} }) as unknown as HTMLElement;
const boot = new Function("localStorage", "document",
  html.match(/<head>[\s\S]*?<script>([\s\S]*?)<\/script>[\s\S]*?<\/head>/)![1]!);

const schemes: [Mode, boolean, "light" | "dark"][] = [
  ["light", false, "light"], ["light", true, "light"],
  ["dark", false, "dark"], ["dark", true, "dark"],
  ["system", false, "light"], ["system", true, "dark"],
];
const combos = (["drafting", "aquatrak", "lab", "tidemark"] as const).flatMap((style) =>
  schemes.map(([mode, prefersDark, scheme]) => [style, mode, prefersDark, scheme] as const));

describe("every style x mode x OS scheme (41-themes)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("index.css has the four styles and eight palettes", () => {
    for (const id of ["aquatrak", "lab", "tidemark", "drafting"]) {
      for (const sel of [`[data-style="${id}"] {`, `[data-palette="${id}-light"] {`, `[data-palette="${id}-dark"] {`]) {
        expect(css).toContain(sel);
      }
    }
  });

  it.each(combos)("%s, mode %s, OS dark %s: saved, reloaded, applied %s and restored at boot", (style, mode, prefersDark, scheme) => {
    const store = new FakeStorage();
    vi.stubGlobal("localStorage", store);
    const look = { style, mode, accent: "periwinkle" } as const;
    saveAppearance(look);
    expect(loadAppearance()).toEqual(look);

    const palette = `${style}-${scheme}`;
    const root = fakeRoot();
    expect(applyAppearance(loadAppearance(), root, prefersDark)).toBe(palette);
    expect([root.dataset.style, root.dataset.palette, root.style.colorScheme]).toEqual([style, palette, scheme]);

    const next = fakeRoot();
    boot(store, { documentElement: next });
    expect([next.dataset.style, next.dataset.palette, next.style.colorScheme]).toEqual([style, palette, scheme]);
  });
});

const files = import.meta.glob("/src/{screens,components}/**/*.tsx", {
  query: "?raw", import: "default", eager: true,
}) as Record<string, string>;
const isExempt = (path: string) => path.includes("/components/ui/") || /\.test\.tsx$/.test(path);
const bypass = /\bshadow-(sm|md|lg|xl|2xl)\b|\bfont-(mono|serif)\b|(boxShadow|borderRadius|fontFamily)\s*:/;

describe("screens follow the AquaTrak style (T129)", () => {
  it("no fixed shadows, fonts or inline radius/shadow/font styles in screens and components", () => {
    expect(Object.keys(files).length).toBeGreaterThan(50);
    const offenders = Object.entries(files).flatMap(([path, src]) =>
      isExempt(path) ? [] : src.split("\n").flatMap((line, i) => (bypass.test(line) ? [`${path}:${i + 1}`] : [])),
    );
    expect(offenders).toEqual([]);
  });

  it("Tailwind radius classes follow the style's --radius", () => {
    expect(css).toMatch(/--radius-lg:\s*var\(--radius\)/);
    expect(css).toMatch(/--radius-2xl:\s*calc\(var\(--radius\)/);
  });
});
