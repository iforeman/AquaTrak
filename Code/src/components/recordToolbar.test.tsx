import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RecordToolbar, { type RecordToolbarProps } from "./RecordToolbar";

const noOp = {
  onFirst: () => {},
  onPrev: () => {},
  onNext: () => {},
  onLast: () => {},
  onScan: () => {},
  onOpen: () => {},
  onEdit: () => {},
  onSetDefault: () => {},
  onDelete: () => {},
  onSearch: () => {},
};

const render = (props: Partial<RecordToolbarProps> = {}) =>
  renderToStaticMarkup(<RecordToolbar {...noOp} hasSelection={false} isDefault={false} search="" {...props} />);

const buttonLabels = (html: string): string[] =>
  [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0].match(/aria-label="([^"]*)"/)?.[1] ?? "");

const buttonTag = (html: string, label: string): string =>
  html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))?.[0] ?? "";

describe("RecordToolbar (look)", () => {
  it("renders its 9 buttons, in order", () => {
    expect(buttonLabels(render())).toEqual([
      "First tank",
      "Previous tank",
      "Next tank",
      "Last tank",
      "Scan a tank",
      "Open tank",
      "Edit tank",
      "Set as default tank",
      "Delete tank",
    ]);
  });

  it("labels the tank actions and keeps the chevrons as titled icons", () => {
    const html = render();
    const text = [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]!.replace(/<svg.*?<\/svg>/g, ""));
    expect(text).toEqual(["", "", "", "", "Scan", "Open", "Edit", "Default", "Delete"]);
    expect(buttonTag(html, "First tank")).toContain('title="First tank"');
  });

  it("disables Open, Edit and Set-as-default when there is no selection", () => {
    const html = render({ hasSelection: false });
    expect(buttonTag(html, "Open tank")).toContain("disabled");
    expect(buttonTag(html, "Edit tank")).toContain("disabled");
    expect(buttonTag(html, "Set as default tank")).toContain("disabled");
  });

  it("enables Open, Edit and Set-as-default when there is a selection", () => {
    const html = render({ hasSelection: true });
    expect(buttonTag(html, "Open tank")).not.toContain("disabled");
    expect(buttonTag(html, "Edit tank")).not.toContain("disabled");
    expect(buttonTag(html, "Set as default tank")).not.toContain("disabled");
  });

  it("labels the default button 'Default tank' with aria-pressed when isDefault", () => {
    const html = render({ isDefault: true });
    expect(buttonTag(html, "Default tank")).toContain('aria-pressed="true"');
    expect(html).not.toContain('aria-label="Set as default tank"');
  });

  it("labels the button 'Set as default tank' (not pressed) otherwise", () => {
    const html = render({ isDefault: false });
    expect(html).toContain('aria-label="Set as default tank"');
    expect(html).not.toContain("aria-pressed");
  });

  it("shows the current search text in the search box", () => {
    expect(render({ search: "tetra" })).toContain('value="tetra"');
  });
});
