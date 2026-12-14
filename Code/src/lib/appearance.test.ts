import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as appearance from "./appearance";
import {
  ACCENTS, DEFAULT_APPEARANCE, PALETTES, STYLES, applyAppearance, loadAppearance, resolvePalette, saveAppearance,
  type Appearance,
} from "./appearance";
import mainSrc from "../main.tsx?raw";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as testdb.ts)
import { readFileSync } from "node:fs";
const html: string = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

class FakeStorage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}
const fakeRoot = () => ({ dataset: {}, style: {} }) as unknown as HTMLElement;
const look = (over: Partial<Appearance> = {}): Appearance => ({ ...DEFAULT_APPEARANCE, ...over });

describe("four looks (42-drafting)", () => {
  it("style names, accent labels and the default", () => {
    expect(STYLES.map((s) => [s.id, s.name])).toEqual([
      ["drafting", "AquaTrak Drafting"], ["aquatrak", "AquaTrak Slate"], ["lab", "AquaTrak Lab"], ["tidemark", "Tidemark"],
    ]);
    expect(ACCENTS.map((a) => a.label)).toEqual(["Periwinkle", "Mint", "Lime", "Amber"]);
    expect(DEFAULT_APPEARANCE).toEqual({ style: "drafting", mode: "system", accent: "periwinkle" });
  });

  it("eight palettes, one per style and mode", () => {
    expect(PALETTES.map((p) => [p.id, p.style, p.mode])).toEqual(
      ["aquatrak", "lab", "tidemark", "drafting"].flatMap((s) => [[`${s}-light`, s, "light"], [`${s}-dark`, s, "dark"]]),
    );
  });

  it("the old pickers' exports are gone", () => {
    for (const name of ["STYLE", "UPGRADE_KEY", "upgradeAppearanceOnce"]) expect(appearance, name).not.toHaveProperty(name);
  });

  it.each(["drafting", "aquatrak", "lab", "tidemark"] as const)("%s resolves every mode and OS scheme", (style) => {
    const got = (["light", "dark", "system"] as const).flatMap((mode) =>
      [false, true].map((prefersDark) => resolvePalette(look({ style, mode }), prefersDark)));
    expect(got).toEqual(["light", "light", "dark", "dark", "light", "dark"].map((s) => `${style}-${s}`));
  });
});

describe("loadAppearance / saveAppearance", () => {
  let store: FakeStorage;
  beforeEach(() => { store = new FakeStorage(); vi.stubGlobal("localStorage", store); });
  afterEach(() => vi.unstubAllGlobals());

  it("nothing saved: the default", () => expect(loadAppearance()).toEqual(DEFAULT_APPEARANCE));

  it("bad JSON, null, a number or a string: the default", () => {
    for (const raw of ["{not json", "null", "42", '"dark"']) {
      store.setItem("appearance", raw);
      expect(loadAppearance(), raw).toEqual(DEFAULT_APPEARANCE);
    }
  });

  it.each([
    [{ style: "hologram", mode: "dark", accent: "mint", v: 2 }, look({ mode: "dark", accent: "mint" })],
    [{ style: "lab", mode: "hologram", accent: "mint", v: 2 }, look({ style: "lab", accent: "mint" })],
    [{ style: "tidemark", mode: "light", accent: "hologram", v: 2 }, look({ style: "tidemark", mode: "light" })],
  ])("an unknown value in %j falls back on its own", (saved, loaded) => {
    store.setItem("appearance", JSON.stringify(saved));
    expect(loadAppearance()).toEqual(loaded);
  });

  it.each([
    [{ style: "clay", mode: "dark", light: "clay-pastel", dark: "clay-night" }, "dark"],
    [{ style: "glass", mode: "light", light: "reef-light", dark: "kelp" }, "light"],
    [{ style: "neu", mode: "system", neu: { light: "clear", dark: "kelp" } }, "system"],
    [{ mode: "dark" }, "dark"],
    [{ style: "lab", mode: "light", accent: "periwinkle" }, "light"],
    [{ style: "tidemark", mode: "dark", accent: "periwinkle" }, "dark"],
  ])("a save without v:2 %j becomes Drafting and keeps its mode", (old, mode) => {
    store.setItem("appearance", JSON.stringify(old));
    expect(loadAppearance()).toEqual({ style: "drafting", mode, accent: "periwinkle" });
  });

  it("a save without v:2 keeps its accent", () => {
    store.setItem("appearance", JSON.stringify({ style: "tidemark", mode: "light", accent: "amber" }));
    expect(loadAppearance()).toEqual({ style: "drafting", mode: "light", accent: "amber" });
  });

  it("a v:2 save keeps its style", () => {
    store.setItem("appearance", JSON.stringify({ style: "lab", mode: "dark", accent: "mint", v: 2 }));
    expect(loadAppearance()).toEqual({ style: "lab", mode: "dark", accent: "mint" });
  });

  it.each(["drafting", "aquatrak", "lab", "tidemark"] as const)("saves %s with v:2 and round-trips it", (style) => {
    saveAppearance({ style, mode: "dark", accent: "lime" });
    expect(store.getItem("appearance")).toBe(`{"style":"${style}","mode":"dark","accent":"lime","v":2}`);
    expect(loadAppearance()).toEqual({ style, mode: "dark", accent: "lime" });
  });

  it("storage that throws is not fatal", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } });
    expect(loadAppearance()).toEqual(DEFAULT_APPEARANCE);
    expect(() => saveAppearance(look({ mode: "dark" }))).not.toThrow();
    expect(applyAppearance(look({ mode: "dark" }), fakeRoot(), false)).toBe("drafting-dark");
  });
});

describe("applyAppearance and the boot script", () => {
  let store: FakeStorage;
  beforeEach(() => { store = new FakeStorage(); vi.stubGlobal("localStorage", store); });
  afterEach(() => vi.unstubAllGlobals());

  const script = html.match(/<head>[\s\S]*?<script>([\s\S]*?)<\/script>[\s\S]*?<\/head>/)?.[1];
  const boot = new Function("localStorage", "document", script!);
  const read = (r: HTMLElement) => [r.dataset.style, r.dataset.palette, r.style.colorScheme, r.dataset.accent];

  it.each(["light", "dark"] as const)("%s: style, palette and color-scheme", (mode) => {
    const root = fakeRoot();
    expect(applyAppearance(look({ style: "lab", mode }), root, false)).toBe(`lab-${mode}`);
    expect(read(root)).toEqual(["lab", `lab-${mode}`, mode, undefined]);
  });

  it("sets the accent only for Tidemark and removes it when switching away", () => {
    const root = fakeRoot();
    applyAppearance(look({ style: "tidemark", accent: "amber" }), root, false);
    expect(root.dataset.accent).toBe("amber");
    applyAppearance(look({ style: "aquatrak", accent: "amber" }), root, false);
    expect("accent" in root.dataset).toBe(false);
  });

  it("index.html ignores a missing save", () => {
    const before = fakeRoot();
    boot(store, { documentElement: before });
    expect(before.dataset.palette).toBeUndefined();
  });

  it.each([
    [look({ style: "tidemark", accent: "mint" }), ["tidemark", "tidemark-dark", "dark", "mint"]],
    [look({ style: "lab", accent: "mint" }), ["lab", "lab-dark", "dark", undefined]],
    [look({ style: "aquatrak", accent: "mint" }), ["aquatrak", "aquatrak-dark", "dark", undefined]],
    [look({ accent: "mint" }), ["drafting", "drafting-dark", "dark", undefined]],
  ])("index.html restores what applyAppearance saved for %j", (a, restored) => {
    applyAppearance(a, fakeRoot(), true);
    const after = fakeRoot();
    boot(store, { documentElement: after });
    expect(read(after)).toEqual(restored);
  });

  it("main.tsx imports the five font packages before rendering", () => {
    const render = mainSrc.indexOf("ReactDOM.createRoot");
    for (const font of [
      "@fontsource-variable/inter", "@fontsource-variable/outfit",
      "@fontsource/geist-mono/400.css", "@fontsource/geist-mono/500.css",
      "@fontsource/barlow-condensed/600.css", "@fontsource/barlow-condensed/700.css",
      "@fontsource-variable/jetbrains-mono",
    ]) {
      const at = mainSrc.indexOf(`import "${font}";`);
      expect(at, font).toBeGreaterThan(-1);
      expect(at, font).toBeLessThan(render);
    }
  });

  it("main.tsx applies the saved mode before rendering, with no one-time move left", () => {
    expect(mainSrc).not.toContain("upgradeAppearanceOnce");
    expect(mainSrc).toMatch(/import \{ applyAppearance, loadAppearance \} from "\.\/lib\/appearance";/);
    expect(mainSrc.indexOf("applyAppearance(loadAppearance())")).toBeLessThan(mainSrc.indexOf("ReactDOM.createRoot"));
  });
});
