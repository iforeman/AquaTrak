import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as appearance from "./appearance";
import {
  DEFAULT_APPEARANCE, PALETTES, STYLE, applyAppearance, loadAppearance, resolvePalette, saveAppearance,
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

describe("one look: AquaTrak (T151)", () => {
  it("one style and one palette per mode", () => {
    expect(STYLE).toBe("aquatrak");
    expect(PALETTES.map((p) => [p.id, p.mode])).toEqual([["aquatrak-light", "light"], ["aquatrak-dark", "dark"]]);
    expect(DEFAULT_APPEARANCE).toEqual({ mode: "system" });
  });

  it("the old pickers' exports are gone", () => {
    for (const name of ["STYLES", "UPGRADE_KEY", "upgradeAppearanceOnce"]) expect(appearance, name).not.toHaveProperty(name);
  });

  it.each([
    ["light", false, "aquatrak-light"], ["light", true, "aquatrak-light"],
    ["dark", false, "aquatrak-dark"], ["dark", true, "aquatrak-dark"],
    ["system", false, "aquatrak-light"], ["system", true, "aquatrak-dark"],
  ] as const)("mode %s, OS dark %s: %s", (mode, prefersDark, id) => {
    expect(resolvePalette({ mode }, prefersDark)).toBe(id);
  });
});

describe("loadAppearance / saveAppearance (T151)", () => {
  let store: FakeStorage;
  beforeEach(() => { store = new FakeStorage(); vi.stubGlobal("localStorage", store); });
  afterEach(() => vi.unstubAllGlobals());

  it("nothing saved: system", () => expect(loadAppearance()).toEqual({ mode: "system" }));

  it("bad JSON, null, a number or an unknown mode: system", () => {
    for (const raw of ["{not json", "null", "42", '"dark"', JSON.stringify({ mode: "hologram" })]) {
      store.setItem("appearance", raw);
      expect(loadAppearance(), raw).toEqual({ mode: "system" });
    }
  });

  it.each([
    [{ style: "clay", mode: "dark", light: "clay-pastel", dark: "clay-night" }, "dark"],
    [{ style: "glass", mode: "light", light: "reef-light", dark: "kelp" }, "light"],
    [{ style: "neu", mode: "system", neu: { light: "clear", dark: "kelp" } }, "system"],
    [{ style: "aquatrak", mode: "dark", light: "aquatrak-light", dark: "aquatrak-dark" }, "dark"],
  ])("an old save %j keeps only its mode", (old, mode) => {
    store.setItem("appearance", JSON.stringify(old));
    expect(loadAppearance()).toEqual({ mode });
  });

  it("saves the mode only and round-trips it", () => {
    saveAppearance({ mode: "dark" });
    expect(store.getItem("appearance")).toBe('{"mode":"dark"}');
    expect(loadAppearance()).toEqual({ mode: "dark" });
  });

  it("storage that throws is not fatal", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } });
    expect(loadAppearance()).toEqual({ mode: "system" });
    expect(() => saveAppearance({ mode: "dark" })).not.toThrow();
    expect(applyAppearance({ mode: "dark" }, fakeRoot(), false)).toBe("aquatrak-dark");
  });
});

describe("applyAppearance and the boot script (T151)", () => {
  let store: FakeStorage;
  beforeEach(() => { store = new FakeStorage(); vi.stubGlobal("localStorage", store); });
  afterEach(() => vi.unstubAllGlobals());

  it.each([["light", "light"], ["dark", "dark"]] as const)("%s: style, palette and color-scheme", (mode, scheme) => {
    const root = fakeRoot();
    expect(applyAppearance({ mode }, root, false)).toBe(`aquatrak-${mode}`);
    expect([root.dataset.style, root.dataset.palette, root.style.colorScheme]).toEqual(["aquatrak", `aquatrak-${mode}`, scheme]);
  });

  it("index.html restores what applyAppearance saved, and ignores a missing save", () => {
    const script = html.match(/<head>[\s\S]*?<script>([\s\S]*?)<\/script>[\s\S]*?<\/head>/)?.[1];
    expect(script).toBeTruthy();
    const boot = new Function("localStorage", "document", script!);
    const before = fakeRoot();
    boot(store, { documentElement: before });
    expect(before.dataset.palette).toBeUndefined();

    applyAppearance({ mode: "system" }, fakeRoot(), true);
    const after = fakeRoot();
    boot(store, { documentElement: after });
    expect([after.dataset.style, after.dataset.palette, after.style.colorScheme]).toEqual(["aquatrak", "aquatrak-dark", "dark"]);
  });

  it("main.tsx applies the saved mode before rendering, with no one-time move left", () => {
    expect(mainSrc).not.toContain("upgradeAppearanceOnce");
    expect(mainSrc).toMatch(/import \{ applyAppearance, loadAppearance \} from "\.\/lib\/appearance";/);
    expect(mainSrc.indexOf("applyAppearance(loadAppearance())")).toBeLessThan(mainSrc.indexOf("ReactDOM.createRoot"));
  });
});
