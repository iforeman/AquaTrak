import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Settings from "./Settings";

const html = renderToStaticMarkup(<Settings />);
const panel = (id: string) => {
  const start = html.indexOf(`<div role="tabpanel" id="settings-panel-${id}"`);
  expect(start).toBeGreaterThan(-1);
  const next = html.indexOf('<div role="tabpanel"', start + 1);
  return html.slice(start, next < 0 ? undefined : next);
};

describe("Settings tabs (modification 07)", () => {
  it("has a General and a Unit Settings tab, General open first", () => {
    expect(html).toContain('role="tablist" aria-label="Settings sections"');
    expect(html).toMatch(/id="settings-tab-general"[^>]*aria-selected="true"[^>]*>General</);
    expect(html).toMatch(/id="settings-tab-units"[^>]*aria-selected="false"[^>]*>Unit Settings</);
    expect(panel("general")).not.toMatch(/^<div[^>]*hidden/);
    expect(panel("units")).toMatch(/^<div[^>]*hidden=""/);
  });

  it("puts every unit, money, date and label setting under Unit Settings", () => {
    const units = panel("units");
    for (const id of ['id="currency"', 'id="kwhPrice"', 'id="date-format"', 'id="unit-Volume"', 'id="unit-Length"',
      'id="unit-Temperature"', 'id="unit-Hardness"', 'id="reading-label-']) {
      expect(units).toContain(id);
      expect(panel("general")).not.toContain(id);
    }
    expect(units).toContain("Reset labels");
  });

  it("arranges Expense categories, Removal reasons and Logbook presets as one Presets block of 3 columns", () => {
    const g = panel("general");
    const presets = g.indexOf(">Presets</h2>");
    expect(presets).toBeGreaterThan(-1);
    const grid = g.slice(presets, presets + 200);
    expect(grid).toMatch(/class="grid gap-4 lg:grid-cols-3"/);
    const block = g.slice(presets, g.indexOf('<section aria-label="Report"'));
    for (const name of ["Expense categories", "Removal reasons", "Logbook presets"]) {
      expect(block).toContain(`<section aria-label="${name}">`);
    }
    expect(html.match(/>Expense categories<\/h2>/g)).toBeNull();
  });

  it("puts Report and Notifications side by side in one block", () => {
    const g = panel("general");
    expect(g).toMatch(/<div class="neu-raised p-4 grid gap-4 md:grid-cols-2"><section aria-label="Report">/);
    const both = g.slice(g.indexOf('<section aria-label="Report">'));
    expect(both).toContain('<section aria-label="Notifications">');
    expect(both).toContain('id="notify-on-due-tasks"');
  });

  it("still offers Appearance, Backup & Restore and AI on General", () => {
    const g = panel("general");
    expect(g).toContain("Backup &amp; Restore");
    expect(g).toContain('id="ai-model"');
  });
});
