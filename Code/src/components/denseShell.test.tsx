import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
// @ts-ignore - Node builtins; the app has no @types/node (as in centredLayout.test.ts; vitest empties css ?raw)
import { readFileSync } from "node:fs";
vi.mock("../hooks/useTanks", () => ({ useTanks: () => ({ data: [] }) }));
vi.mock("../hooks/useTankSummary", () => ({ useTankSummary: () => null }));
const css = readFileSync(new URL("../index.css", import.meta.url), "utf8") as string;
const { default: Shell, showsTankPicker, showsTankRail } = await import("./Shell");
const { TankHeaderView } = await import("./TankHeader");
const shell = (path: string) => renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><Shell /></MemoryRouter>);

describe("dense shell (37-dense-01)", () => {
  it("offers the tank switcher only on pages that use the tank", () => {
    const uses = ["/", "/tank/t1", "/tank/t1/edit", "/tank/t1/log", "/stock/t1", "/care/t1", "/aquadex", "/aquadex/neon-tetra",
      "/tools/help-me-choose", "/water/tap"];
    const not = ["/settings", "/equipment", "/tank/scan", "/tools", "/tools/compat", "/tools/fertiliser", "/diagnose", "/algae",
      "/sos/tank", "/water/kits", "/finances", "/finances/overview", "/budget", "/suppliers", "/customers", "/invoices",
      "/breeding", "/breeding/1", "/help", "/help/map"];
    for (const p of uses) expect(showsTankPicker(p), p).toBe(true);
    for (const p of not) {
      expect(showsTankPicker(p), p).toBe(false);
      expect(showsTankRail(p), p).toBe(false);
      expect(shell(p), p).not.toContain("Select a tank");
    }
    expect(shell("/aquadex")).toContain("Select a tank");
    for (const p of ["/", "/tank/t1", "/stock/t1", "/tools/help-me-choose", "/water/tap"]) expect(showsTankRail(p), p).toBe(true);
    for (const p of ["/aquadex", "/aquadex/x"]) expect(showsTankRail(p), p).toBe(false);
  });

  it("hooks present on a tank page", () => {
    const html = shell("/tank/t1");
    for (const hook of ["data-app-brand", "data-app-rail", "data-nav-label", "data-tank-tabs"]) expect(html, hook).toContain(hook);
    expect(html).toMatch(/<a [^>]*title="Finances"/);
  });

  it("no rule caps a page's width", () => {
    expect(css).toMatch(/\[data-app-main\] > \* \{[^}]*max-width: none/);
    expect(css).not.toContain("max-width: 96rem");
  });

  it("the aquarium's actions are labelled buttons, not bare icons", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><TankHeaderView name="River" meta="Display · 60 L" editTo="/tank/t1/edit" /></MemoryRouter>,
    );
    expect(html).toContain("data-page-header");
    expect(html).not.toContain("rounded-full p-0");
    const text = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], m[2]!.replace(/<[^>]+>/g, "").trim()]);
    expect(text).toEqual([["/tank/t1/edit", "Edit"], ["/tank/t1/report", "Report"], ["/tanks", "All aquariums"]]);
  });
});
