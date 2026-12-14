// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { MODULES, activeModule } from "./ModuleBar";
import HubBackLink from "./HubBackLink";
import ToolsHub from "../screens/ToolsHub";

const SECTIONS: [string, [string, string][]][] = [
  ["Health & Diagnostics", [["Diagnose", "/diagnose"], ["SOS", "/sos/tank"], ["Algae", "/algae"]]],
  ["Water & Dosing", [["Fertiliser", "/tools/fertiliser"], ["Tap water", "/water/tap"], ["Test kits", "/water/kits"], ["Calculators", "/tools/calculators"]]],
  ["Tank & Stocking Planning", [["Tank size", "/tools/tank-size"], ["Help me choose", "/tools/help-me-choose"], ["Compatibility", "/tools/compat"]]],
];
const CHILDREN = SECTIONS.flatMap(([, tools]) => tools.map(([, to]) => to));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

afterEach(cleanup);

describe("Tools module (34-ui-01 T232)", () => {
  it("the sidebar has one Tools item instead of the ten tool modules", () => {
    for (const to of CHILDREN) expect(MODULES.some((m) => m.to === to)).toBe(false);
    expect(MODULES.filter((m) => m.label === "Tools")).toEqual([expect.objectContaining({ to: "/tools" })]);
  });

  it("every tool screen reads as the Tools module; a tank's own fertiliser page stays with Aquariums", () => {
    for (const p of [...CHILDREN, "/tools", "/sos/ich"]) expect(activeModule(p)).toBe("/tools");
    expect(activeModule("/tank/1/fertiliser")).toBe("/tanks");
  });

  it("the hub lists the ten tools in three titled sections, each card a link with a tip", () => {
    const { container } = render(<MemoryRouter><ToolsHub /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tools & Calculators");
    expect(container.querySelector("[data-page]")).not.toBeNull();
    const h2s = screen.getAllByRole("heading", { level: 2 });
    expect(h2s.map((h) => h.textContent)).toEqual(SECTIONS.map(([s]) => s));
    SECTIONS.forEach(([, tools], i) => {
      const section = h2s[i]!.closest("section")!;
      expect(section).not.toBeNull();
      const links = within(section).getAllByRole("link");
      expect(links.map((a) => a.getAttribute("href"))).toEqual(tools.map(([, to]) => to));
      for (const [label] of tools) {
        within(section).getByRole("link", { name: new RegExp(`^${esc(label)}\\b`) });
        const tip = within(section).getByRole("button", { name: new RegExp(`^About ${esc(label)}:`) });
        expect(tip.getAttribute("aria-label")!.length).toBeGreaterThan(`About ${label}: `.length + 40);
        expect(tip.closest(".neu-raised")).not.toBeNull();
      }
    });
  });

  it("each tool screen shows ← Back to Tools; the hub and other screens do not", () => {
    for (const p of [...CHILDREN, "/sos/ich"]) {
      const { unmount } = render(<MemoryRouter><HubBackLink pathname={p} /></MemoryRouter>);
      const back = screen.getByRole("link", { name: /Back to Tools/ });
      expect(back.getAttribute("href")).toBe("/tools");
      expect(back.className).toContain("text-[var(--neu-accent-ink)]"); // 37-dense-01: a small text link
      unmount();
    }
    for (const p of ["/tools", "/", "/tank/1/fertiliser", "/aquadex", "/settings"]) {
      const { container, unmount } = render(<MemoryRouter><HubBackLink pathname={p} /></MemoryRouter>);
      expect(container.querySelector("a")).toBeNull();
      unmount();
    }
  });
});
