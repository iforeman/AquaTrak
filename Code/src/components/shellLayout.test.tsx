import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import shellSrc from "./Shell.tsx?raw";
import moduleBarSrc from "./ModuleBar.tsx?raw";
vi.mock("../hooks/useTanks", () => ({ useTanks: () => ({ data: [] }) }));
vi.mock("../hooks/useTankSummary", () => ({ useTankSummary: () => null }));
const { default: Shell } = await import("./Shell");

const render = (path: string) =>
  renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><Shell /></MemoryRouter>);

describe("AquaTrak shell (T146)", () => {
  const html = render("/equipment");

  it("the sidebar comes first and holds the brand and the modules", () => {
    const aside = html.match(/<aside data-app-nav[^>]*>([\s\S]*?)<\/aside>/);
    expect(aside, "an <aside data-app-nav> sidebar").toBeTruthy();
    expect(aside![1]).toContain("AquaTrak");
    expect(aside![1]).toContain('aria-label="Modules"');
    expect(html.indexOf("<aside data-app-nav")).toBeLessThan(html.indexOf("<main"));
  });

  it("is a sidebar from md and a bar on top below it", () => {
    expect(shellSrc).toContain("md:grid-cols-[14rem_minmax(0,1fr)]");
    expect(shellSrc).toContain("grid-cols-[minmax(0,1fr)]");
    expect(moduleBarSrc).toMatch(/className="flex min-w-0 gap-1 overflow-x-auto md:flex-col/);
  });

  it("one module is active, filled with the sidebar's active colour", () => {
    const current = html.match(/<a[^>]*aria-current="page"[^>]*>.*?<\/a>/g) ?? [];
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('href="/equipment"');
    expect(moduleBarSrc).toContain("aria-[current=page]:bg-[var(--neu-nav-active)]");
    expect(moduleBarSrc).toContain("aria-[current=page]:text-[var(--neu-on-nav-active)]");
    expect(moduleBarSrc).toContain("text-[var(--neu-on-nav)]");
    expect(moduleBarSrc).not.toContain("neu-btn");
  });

  it("module links are 44 px touch targets with their icon before the label", () => {
    const links = html.match(/<a [^>]*href="\/[^"]*"[^>]*>[\s\S]*?<\/a>/g) ?? [];
    const modules = links.filter((a) => a.includes("min-h-11"));
    expect(modules.length).toBe(8); // 35-build-01 Breeding; 34-ui-01: Finances replaces Budget and Suppliers
    for (const a of modules) expect(a.indexOf("<svg")).toBeLessThan(a.indexOf("</svg>"));
  });

  it("the top bar holds the tank picker, the rail sits on the right from xl", () => {
    const html = render("/"); // 37-dense-01: only pages that use the tank draw the top bar and rail
    const header = html.match(/<header data-app-header[^>]*>([\s\S]*?)<\/header>/);
    expect(header).toBeTruthy();
    expect(header![0]).toContain("xl:hidden");
    expect(html).toContain('aria-label="Tank summary"');
    expect(shellSrc).toMatch(/hidden min-h-0 overflow-y-auto xl:block">\s*<TankSummaryRail \/>/);
    expect(shellSrc).toContain("xl:grid-cols-[minmax(0,1fr)_15rem]");
  });

  it("the page scrolls on its own and the chrome is hidden in print", () => {
    expect(html).toMatch(/<main data-app-main="true" class="min-h-0 min-w-0 overflow-y-auto/);
    expect(shellSrc).toMatch(/<aside data-app-nav data-print-hide /);
    expect(shellSrc).toMatch(/<header data-app-header data-print-hide /);
    expect(html).toContain('role="status"');
  });

  it("hooks present for the look layouts", () => {
    const html = render("/");
    expect(html).toContain("data-app-brand");
    expect(html).toContain("data-app-rail");
    expect(html.match(/<span data-nav-label="true">/g)).toHaveLength(8);
    expect(html).toMatch(/<a [^>]*title="Finances"/);
  });

  it("only theme tokens: no raw colours or fixed shadows", () => {
    for (const src of [shellSrc, moduleBarSrc]) {
      expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|\b(bg|text|border)-(white|black|slate|gray|red|green|blue)\b|shadow-(sm|md|lg)/);
    }
  });
});
