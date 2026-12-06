import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppearanceSettings } from "./AppearanceSettings";
import type { Appearance } from "../lib/appearance";
import settingsSrc from "../screens/Settings.tsx?raw";

const render = (value: Appearance) => renderToStaticMarkup(<AppearanceSettings value={value} onChange={() => {}} />);

const nodes = (n: any): any[] => {
  if (Array.isArray(n)) return n.flatMap(nodes);
  if (!n?.props) return [];
  if (typeof n.type === "function") return nodes(n.type(n.props));
  return [n, ...nodes(n.props.children)];
};
const click = (value: Appearance, label: string) => {
  const onChange = vi.fn();
  const buttons = nodes(AppearanceSettings({ value, onChange })).filter((n) => n.type === "button");
  const match = buttons.find((b) => nodes(b.props.children).some((c) => c.props.children === label));
  match.props.onClick();
  return onChange.mock.calls[0]![0] as Appearance;
};

describe("AppearanceSettings (T151)", () => {
  it("only the three mode buttons, the current one pressed", () => {
    const html = render({ mode: "dark" });
    expect(html).toContain("Appearance");
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-pressed="true"[^>]*>.*?Dark/);
    for (const label of ["Light", "Dark", "System"]) expect(html).toContain(label);
  });

  it("no style or palette pickers and no previews", () => {
    const html = render({ mode: "system" });
    expect(html).not.toContain('role="radiogroup"');
    expect(html).not.toContain('role="radio"');
    expect(html).not.toContain("data-style=");
    expect(html).not.toContain("data-palette=");
    for (const gone of ["Style", "Light palette", "Dark palette", "Neumorphism", "Claymorphism", "Deep Marine"]) {
      expect(html, gone).not.toContain(gone);
    }
  });

  it.each([["Light", "light"], ["Dark", "dark"], ["System", "system"]] as const)("%s sets mode %s", (label, mode) => {
    expect(click({ mode: "dark" }, label)).toEqual({ mode });
  });

  it("the mode group wraps instead of scrolling sideways", () => {
    expect(render({ mode: "light" })).toMatch(/role="group"[^>]*flex-wrap/);
  });

  it("Settings still mounts the panel and saves and applies on change", () => {
    expect(settingsSrc).toContain("<AppearanceSettings value={appearance} onChange={changeAppearance} />");
    expect(settingsSrc).toMatch(/saveAppearance\(a\);\s*applyAppearance\(a\);/);
  });
});
