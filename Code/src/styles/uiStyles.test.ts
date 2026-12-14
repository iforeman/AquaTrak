import { describe, it, expect } from "vitest";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as testdb.ts)
import { readFileSync } from "node:fs";
const css: string = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const shell: string = readFileSync(new URL("../components/Shell.tsx", import.meta.url), "utf8");

const DONE: string[] = ["aquatrak", "lab", "tidemark", "drafting"];

const block = (id: string) => {
  const m = css.match(new RegExp(`\\[data-style="${id}"\\]\\s*\\{([\\s\\S]*?)\\}`));
  if (!m) throw new Error(`[data-style="${id}"] block not found in index.css`);
  return m[1]!;
};
const decl = (body: string, name: string) => body.match(new RegExp(`--${name}\\s*:\\s*([^;]+);`))?.[1]!.trim();

const REQUIRED = ["neu-font", "radius", "neu-radius-sm", "neu-radius", "neu-radius-lg",
  "neu-raised", "neu-raised-sm", "neu-pressed", "neu-pressed-sm"];
const COLOURS = ["surface", "card", "shadow", "highlight", "accent", "accent-ink", "accent-2",
  "text", "text-muted", "ok", "warn", "bad", "on-accent"];

describe("UI style hooks (T124)", () => {
  it("the utilities read the style hooks, with today's look as the fallback", () => {
    expect(css).toMatch(/@utility neu-raised \{[^}]*border: var\(--neu-border, 0 solid transparent\)/);
    expect(css).toMatch(/@utility neu-btn \{[^}]*border: var\(--neu-btn-border, 1px solid color-mix\(in srgb, var\(--neu-accent\) 30%, transparent\)\)/);
    for (const u of ["neu-btn", "neu-btn-primary", "neu-chip"]) {
      const body = css.match(new RegExp(`@utility ${u} \\{([\\s\\S]*?)\\n\\}`))?.[1] ?? "";
      expect(body, u).toContain("text-transform: var(--neu-case, none)");
      expect(body, u).toContain("letter-spacing: var(--neu-tracking, normal)");
    }
    for (const u of ["neu-btn", "neu-btn-primary"]) {
      const body = css.match(new RegExp(`@utility ${u} \\{([\\s\\S]*?)\\n\\}`))?.[1] ?? "";
      expect(body, u).toContain("transform: var(--neu-press, none)");
    }
  });

  it("font, page background and header follow the style", () => {
    expect(css).toMatch(/--font-sans: var\(--neu-font,/);
    expect(css).toMatch(/--font-heading: var\(--neu-font,/);
    expect(css).toMatch(/\[data-style\]\s*\{[^}]*font-family: var\(--neu-font,/);
    expect(css).toMatch(/\[data-app-root\]\s*\{[^}]*background-image: var\(--neu-page, none\)/);
    expect(css).toMatch(/\[data-app-header\]\s*\{[^}]*background-image: var\(--neu-header, none\)/);
    expect(shell).toMatch(/<div data-app-root /);
    expect(shell).toMatch(/<header data-app-header /);
  });

});

describe("UI style blocks (T124-T127)", () => {
  it("the styles are exactly aquatrak, lab, tidemark and drafting", () => {
    expect([...css.matchAll(/\[data-style="([\w-]+)"\] \{/g)].map((m) => m[1])).toEqual(DONE);
  });

  it.each(DONE)("%s defines every shape token", (id) => {
    const body = block(id);
    for (const t of REQUIRED) expect(decl(body, t), `--${t} in ${id}`).toBeTruthy();
  });

  it.each(DONE)("%s sets no palette colour and no raw colour but black alpha", (id) => {
    const body = block(id);
    for (const c of COLOURS) expect(decl(body, `neu-${c}`), `--neu-${c} in ${id}`).toBeUndefined();
    for (const hex of body.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) {
      expect(hex, `${hex} in ${id}`).toMatch(/^#0{6}[0-9a-fA-F]{2}$/);
    }
  });

  it.each(DONE)("%s small radius suits a textarea (24px or less)", (id) => {
    expect(parseFloat(decl(block(id), "neu-radius-sm") ?? "0"), `--neu-radius-sm in ${id}`).toBeLessThanOrEqual(24);
  });

  it.each(DONE)("%s shadows are never `none` (other rules append to them)", (id) => {
    const body = block(id);
    for (const t of ["neu-raised", "neu-raised-sm", "neu-pressed", "neu-pressed-sm"]) {
      expect(decl(body, t), `--${t} in ${id}`).not.toBe("none");
    }
  });

  it.each(DONE)("%s page background tints stay at 12 percent or less, in accent only", (id) => {
    const page = decl(block(id), "neu-page") ?? "";
    for (const m of page.matchAll(/color-mix\(in srgb,var\(--neu-([\w-]+)\) (\d+)%,transparent\)/g)) {
      expect(["accent", "accent-ink", "text", "highlight"], `--neu-page colour in ${id}`).toContain(m[1]);
      expect(Number(m[2]), `--neu-page in ${id}`).toBeLessThanOrEqual(m[1] === "text" ? 8 : 12);
    }
  });

  it.each(DONE)("%s card and well tints stay within the palette budget", (id) => {
    const body = block(id);
    for (const hook of ["neu-raised-bg", "neu-well-bg"]) {
      const v = decl(body, hook);
      if (!v) continue;
      const accent = v.match(/^color-mix\(in srgb,var\(--neu-accent\) (\d+)%,var\(--neu-(card,var\(--neu-surface\)|surface)\)\)$/);
      const text = v.match(/^color-mix\(in srgb,var\(--neu-text\) (\d+)%,var\(--neu-(card,var\(--neu-surface\)|surface)\)\)$/);
      const glass = v.match(/^color-mix\(in srgb,var\(--neu-card,var\(--neu-surface\)\) (\d+)%,transparent\)$/);
      const canvas = v === "var(--neu-canvas)";
      expect(accent || text || glass || canvas,`--${hook} in ${id}: ${v}`).toBeTruthy();
      if (accent) expect(Number(accent[1]), `--${hook} in ${id}`).toBeLessThanOrEqual(12);
      if (text) expect(Number(text[1]), `--${hook} in ${id}`).toBeLessThanOrEqual(8);
      if (glass) expect(Number(glass[1]), `--${hook} in ${id}`).toBeGreaterThanOrEqual(75);
    }
  });

  it("the utilities read the card and well tints", () => {
    expect(css).toMatch(/@utility neu-raised \{[^}]*background: var\(--neu-raised-bg, var\(--neu-card, var\(--neu-surface\)\)\) padding-box, var\(--neu-card-rim, var\(--neu-raised-bg, var\(--neu-card, var\(--neu-surface\)\)\)\) border-box;/);
    expect(css).toMatch(/@utility neu-btn-primary \{[^}]*background: var\(--neu-btn-primary-bg, var\(--neu-accent-ink\)\);/);
    expect(css).toMatch(/@utility neu-btn-primary \{[^}]*box-shadow: var\(--neu-btn-primary-shadow, var\(--neu-raised-sm\)\);/);
    expect(css).toMatch(/@utility neu-raised \{[^}]*backdrop-filter: var\(--neu-blur, none\)/);
    expect(css).toMatch(/@utility neu-btn \{[^}]*background: var\(--neu-raised-bg, var\(--neu-card, var\(--neu-surface\)\)\)/);
    for (const u of ["neu-pressed", "neu-inset", "neu-chip"]) {
      expect(css, u).toMatch(new RegExp(`@utility ${u} \\{[^}]*background: var\\(--neu-well-bg, var\\(--neu-surface\\)\\)`));
    }
  });
});
