import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppearanceSettings } from "./AppearanceSettings";
import { ACCENTS, STYLES, type Appearance } from "../lib/appearance";
import src from "./AppearanceSettings.tsx?raw";
import settingsSrc from "../screens/Settings.tsx?raw";

const render = (value: Appearance) => renderToStaticMarkup(<AppearanceSettings value={value} onChange={() => {}} />);

const nodes = (n: any): any[] => {
  if (Array.isArray(n)) return n.flatMap(nodes);
  if (!n?.props) return [];
  if (typeof n.type === "function") return nodes(n.type(n.props));
  return [n, ...nodes(n.props.children)];
};
const base: Appearance = { style: "aquatrak", mode: "dark", accent: "periwinkle" };
const tidemark: Appearance = { ...base, style: "tidemark" };
const click = (value: Appearance, label: string) => {
  const onChange = vi.fn();
  const buttons = nodes(AppearanceSettings({ value, onChange })).filter((n) => n.type === "button");
  const match = buttons.find(
    (b) => b.props["aria-label"] === label || nodes(b.props.children).some((c) => c.props.children === label),
  );
  match.props.onClick();
  return onChange.mock.calls[0]![0] as Appearance;
};
const groups = (value: Appearance) =>
  nodes(AppearanceSettings({ value, onChange: () => {} })).filter((n) => n.props.role === "radiogroup");
const checked = (value: Appearance, group: string) => {
  const radios = nodes(groups(value).find((g) => g.props["aria-label"] === group)!.props.children).filter(
    (n) => n.props.role === "radio",
  );
  return radios.flatMap((r, i) => (r.props["aria-checked"] ? [i] : []));
};

describe("AppearanceSettings", () => {
  it("shows four looks with names, blurbs and eight swatches each", () => {
    const html = render(base);
    expect(html).toContain("Appearance");
    expect(html).toContain("Pick a look, then light, dark or follow the system.");
    expect(html.match(/role="radio"/g)).toHaveLength(4);
    expect(html.match(/--sw:#/g)).toHaveLength(32);
    for (const { name, blurb } of STYLES) {
      expect(html).toContain(name);
      expect(html).toContain(blurb);
    }
    expect(STYLES[0]!.id).toBe("drafting");
    expect(html.indexOf("AquaTrak Drafting")).toBeLessThan(html.indexOf("AquaTrak Slate"));
  });

  it("wraps the look cards in one, two or four columns", () => {
    expect(render(base)).toMatch(/aria-label="Look" class="[^"]*\bgrid-cols-1\b[^"]*\bsm:grid-cols-2\b[^"]*\bxl:grid-cols-4\b/);
  });

  it("checks exactly one look, following the value", () => {
    STYLES.forEach(({ id }, i) => expect(checked({ ...base, style: id }, "Look")).toEqual([i]));
  });

  it("checks exactly one accent, following the value", () => {
    ACCENTS.forEach(({ id }, i) => expect(checked({ ...tidemark, accent: id }, "Accent")).toEqual([i]));
  });

  it("offers accents only for Tidemark", () => {
    expect(groups(base).map((g) => g.props["aria-label"])).toEqual(["Look"]);
    expect(groups({ ...base, style: "lab" }).map((g) => g.props["aria-label"])).toEqual(["Look"]);
    expect(groups({ ...base, style: "drafting" }).map((g) => g.props["aria-label"])).toEqual(["Look"]);
    expect(groups(tidemark).map((g) => g.props["aria-label"])).toEqual(["Look", "Accent"]);
    for (const { label } of ACCENTS) expect(render(tidemark)).toContain(`aria-label="${label}"`);
  });

  it.each(STYLES)("clicking $name sets the style", ({ id, name }) => {
    expect(click(base, name)).toEqual({ ...base, style: id });
  });

  it.each([["Light", "light"], ["Dark", "dark"], ["System", "system"]] as const)("%s sets mode %s", (label, mode) => {
    expect(click(tidemark, label)).toEqual({ ...tidemark, mode });
  });

  it.each(ACCENTS)("clicking $label sets the accent", ({ id, label }) => {
    expect(click(tidemark, label)).toEqual({ ...tidemark, accent: id });
  });

  it("presses the current mode only", () => {
    const html = render(base);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-pressed="true"[^>]*>.*?Dark/);
  });

  it("keeps hex colours out of the component", () => {
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("the mode group wraps instead of scrolling sideways", () => {
    expect(render(base)).toMatch(/role="group"[^>]*flex-wrap/);
  });

  it("Settings still mounts the panel and saves and applies on change", () => {
    expect(settingsSrc).toContain("<AppearanceSettings value={appearance} onChange={changeAppearance} />");
    expect(settingsSrc).toMatch(/saveAppearance\(a\);\s*applyAppearance\(a\);/);
  });
});
