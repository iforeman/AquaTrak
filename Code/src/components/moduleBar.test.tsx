import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import ModuleBar, { MODULES, activeModule } from "./ModuleBar";
import hub from "../screens/ToolsHub.tsx?raw";

const hrefs = (html: string): string[] =>
  [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);

describe("ModuleBar (look)", () => {
  it("lists all 17 modules in MODULES order (24-issues-05 added Help & tutorial)", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/"]}>
        <ModuleBar pathname="/" />
      </MemoryRouter>,
    );
    expect(MODULES).toHaveLength(9);// 35-build-01 Breeding; 34-ui-01: tools folded into Tools, Budget and Suppliers into Finances
    expect(hrefs(html)).toEqual(MODULES.map((m) => m.to));
    expect(MODULES[0]).toMatchObject({ to: "/", label: "Home" });
    expect(hrefs(html)[0]).toBe("/");
    expect(MODULES.find((m) => m.label === "Aquariums")?.to).toBe("/tanks");

    const aquadex = MODULES.findIndex((m) => m.to === "/aquadex");
    expect(MODULES[aquadex + 1]).toMatchObject({ to: "/tools", label: "Tools" });
    expect(hub).toContain("/tools/fertiliser");
    expect(hub).toContain("/tools/calculators");

    expect(html).toContain("Aquariums");
    expect(html).not.toContain("My Tanks");
  });

  it("activeModule folds nested screens to their module, else none", () => {
    expect(activeModule("/")).toBe("/");
    expect(activeModule("/tanks")).toBe("/tanks");
    expect(activeModule("/tank/1/test")).toBe("/tanks");
    expect(activeModule("/sos/ich")).toBe("/tools"); // 34-ui-01: SOS is a Tools child
    expect(activeModule("/aquadex/neon")).toBe("/aquadex");
    expect(activeModule("/settings")).toBe("/settings");
    expect(activeModule("/nope")).toBe("");
  });

  it("the /fish, /plants and /invertebrates redirects fold into the Aquadex", () => {
    expect(activeModule("/plants")).toBe("/aquadex");
    expect(activeModule("/fish")).toBe("/aquadex");
    expect(activeModule("/invertebrates")).toBe("/aquadex");
    expect(activeModule("/plants/t1")).toBe("");
  });

  it("activeModule covers every tank screen and each module's own route", () => {
    for (const p of ["/tank/scan", "/stock/1", "/tank/1/plants", "/care/1"]) {
      expect(activeModule(p)).toBe("/tanks");
    }
    expect(activeModule("/aquadex")).toBe("/aquadex");
    for (const m of MODULES) expect(activeModule(m.to)).toBe(m.to);
  });

  it("marks only the current module as aria-current page", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/settings"]}>
        <ModuleBar pathname="/settings" />
      </MemoryRouter>,
    );
    const current = html.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('href="/settings"');
  });
});
