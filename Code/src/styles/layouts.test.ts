import { describe, it, expect } from "vitest";
// @ts-ignore
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8") as string;

type Rule = { selector: string; body: string; within: string[] };

function parse(source: string): Rule[] {
  const rules: Rule[] = [];
  const stack: { selector: string; body: string }[] = [];
  let text = "";
  for (const ch of source) {
    if (ch === "{") {
      stack.push({ selector: text.trim(), body: "" });
      text = "";
    } else if (ch === "}") {
      const open = stack.pop()!;
      rules.push({ selector: open.selector, body: (open.body + text).trim(), within: stack.map((s) => s.selector) });
      text = "";
    } else if (ch === ";") {
      const top = stack[stack.length - 1];
      if (top) top.body += `${text.trim()}; `;
      text = "";
    } else {
      text += ch;
    }
  }
  return rules;
}

const rules = parse(css);
const layout = rules.filter((r) => /^\[data-style="(lab|tidemark)"\]\s+\S/.test(r.selector));
const body = (selector: string, ...within: string[]) =>
  rules.find((r) => r.selector === selector && r.within.join("|") === within.join("|"))?.body ?? "";
const lab = (rest: string) => `[data-style="lab"] ${rest}`;
const tide = (rest: string) => `[data-style="tidemark"] ${rest}`;

describe("tidemark layout (41-themes)", () => {
  it("the root is a 76px rail column with 16px padding and a 12px gap", () => {
    const root = body(tide("[data-app-root]"));
    expect(root).toContain("grid-template-columns: 76px minmax(0,1fr)");
    expect(root).toContain("padding: 16px");
    expect(root).toContain("gap: 12px");
  });

  it("the nav is a graphite rail of icon keys with a signal dot on the active one", () => {
    const nav = body(tide("[data-app-nav]"));
    expect(nav).toContain("width: 76px");
    expect(nav).toContain("border-radius: 32px");
    expect(nav).toContain("background: var(--neu-rail-bg)");
    expect(nav).toContain("box-shadow: var(--neu-rail-shadow)");
    const link = body(tide("[data-app-nav] a"));
    expect(link).toContain("width: 48px");
    expect(link).toContain("height: 48px");
    expect(link).toContain("border-radius: 14px");
    expect(link).toContain("justify-content: center");
    const active = body(tide('[data-app-nav] a[aria-current="page"]'));
    expect(active).toContain("background: var(--neu-rail-active)");
    expect(active).toContain("box-shadow: var(--neu-tab-raised)");
    const dot = body(tide('[data-app-nav] a[aria-current="page"]::after'));
    expect(dot).toContain("width: 7px");
    expect(dot).toContain("box-shadow: 0 0 8px var(--neu-signal)");
  });

  it("hides the labels, brand text and version chip visually", () => {
    expect(body(tide("[data-nav-label]"))).toContain("clip-path: inset(50%)");
    expect(body(tide("[data-app-brand]"))).toContain("font-size: 0");
    expect(body(tide("[data-app-brand] .neu-chip"))).toContain("clip-path: inset(50%)");
  });

  it("main and the tank rail are plates", () => {
    const main = body(tide("[data-app-main]"));
    expect(main).toContain("border-radius: 32px");
    expect(main).toContain("padding: 20px");
    expect(main).toContain("linear-gradient(var(--neu-canvas),var(--neu-surface))");
    expect(main).toContain("box-shadow: var(--neu-stage-shadow)");
    expect(body(tide("[data-app-rail] aside"))).toContain("border-radius: 32px");
  });

  it("buttons are 44px pills, leaving icon-only padding alone", () => {
    const pill = body(`${tide(".neu-btn")}, ${tide(".neu-btn-primary")}`);
    expect(pill).toContain("border-radius: 999px");
    expect(pill).toContain("min-height: 44px");
    expect(body(`${tide(".neu-btn:not(.p-0)")}, ${tide(".neu-btn-primary:not(.p-0)")}`)).toContain("padding: 0 20px");
  });

  it("turns the rail into a top row below 768px", () => {
    const within = "@media (max-width: 767px)";
    expect(body(tide("[data-app-root]"), within)).toContain("grid-template-columns: minmax(0,1fr)");
    expect(body(tide("[data-app-nav] nav"), within)).toContain("flex-direction: row");
  });

  it("reads colours only from tokens", () => {
    const own = rules.filter((r) => r.selector.startsWith('[data-style="tidemark"] '));
    expect(own.length).toBeGreaterThan(0);
    for (const r of own) expect(r.body, r.selector).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\b(rgb|hsl|oklch)a?\(/);
  });
});

describe("lab layout (41-themes)", () => {
  it("the root is one column under a 60px top bar", () => {
    const root = body(lab("[data-app-root]"));
    expect(root).toContain("grid-template-columns: minmax(0,1fr)");
    expect(root).toContain("grid-template-rows: 60px minmax(0,1fr) auto");
    expect(body(lab("[data-app-root] > *"))).toContain("grid-column: 1");
  });

  it("the nav is a row of pills with the active one filled", () => {
    expect(body(lab("[data-app-nav]"))).toContain("flex-direction: row");
    expect(body(lab("[data-app-nav] nav"))).toContain("flex-direction: row");
    expect(body(lab('[data-app-nav] a[aria-current="page"]'))).toContain("background: var(--neu-accent-ink)");
  });

  it("main is a framed sheet", () => {
    const main = body(lab("[data-app-main]"));
    expect(main).toContain("border: 1px solid var(--neu-line)");
    expect(main).toContain("border-radius: var(--neu-radius-xl)");
    expect(main).toContain("box-shadow: var(--neu-raised)");
  });

  it("the tank tabs sit in a recessed track with a raised active tab", () => {
    const track = body(lab("[data-tank-tabs] > nav:first-child"));
    expect(track).toContain("background: var(--neu-hover)");
    expect(track).toContain("padding: 3px");
    expect(track).toContain("border-radius: 11px");
    const active = body(lab('[data-tank-tabs] > nav:first-child a[aria-current="page"]'));
    expect(active).toContain("background: var(--neu-accent-ink)");
    expect(active).toContain("box-shadow: var(--neu-tab-raised)");
  });

  it("drops inactive labels under 1240px and wraps the bar under 860px", () => {
    expect(body(lab('[data-app-nav] a:not([aria-current="page"]) [data-nav-label]'), "@media (max-width: 1239px)")).toContain("clip-path: inset(50%)");
    expect(body(lab("[data-app-nav]"), "@media (max-width: 859px)")).toContain("flex-wrap: wrap");
  });

  it("layout rules sit outside @layer and hold no hex colour", () => {
    expect(layout.length).toBeGreaterThan(0);
    for (const r of layout) {
      expect(r.within.filter((w) => w.startsWith("@layer") || w.startsWith("@utility")), r.selector).toEqual([]);
      expect(r.body, r.selector).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});

describe("drafting layout (42-drafting)", () => {
  const draft = (rest: string) => `[data-style="drafting"] ${rest}`;
  const all = (rest: string) =>
    rules.filter((r) => r.selector === draft(rest) && r.within.length === 0).map((r) => r.body).join(" ");

  it("copies the top-bar rules", () => {
    expect(all("[data-app-root]")).toContain("grid-template-rows: 60px minmax(0,1fr) auto");
    expect(all("[data-app-nav]")).toContain("flex-direction: row");
    expect(all("[data-tank-tabs] > nav:first-child")).toContain("width: fit-content");
  });

  it("draws a 24px grid on the stage", () => {
    const main = all("[data-app-main]");
    expect(main).toContain("linear-gradient(var(--neu-grid) 1px,transparent 1px)");
    expect(main).toContain("linear-gradient(90deg,var(--neu-grid) 1px,transparent 1px)");
    expect(main).toContain("background-size: 24px 24px");
  });

  it.each([["safe", "ok"], ["caution", "warn"], ["danger", "bad"]])("the %s level badge uses the %s tint", (level, tone) => {
    const badge = all(`[data-slot="level-badge"][data-level="${level}"]`);
    expect(badge).toContain(`background: var(--neu-${tone}-tint)`);
    expect(badge).toContain(`color: var(--neu-${tone})`);
  });

  it("every rule sits outside @layer and holds no hex colour", () => {
    const own = rules.filter((r) => r.selector.startsWith('[data-style="drafting"] '));
    expect(own.length).toBeGreaterThan(0);
    for (const r of own) {
      expect(r.within.filter((w) => w.startsWith("@layer") || w.startsWith("@utility")), r.selector).toEqual([]);
      expect(r.body, r.selector).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});
