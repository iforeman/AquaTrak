import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Callout, TankStage, zoneStock } from "./TankStage";

describe("Callout", () => {
  it.each([
    ["ok", "safe", "var(--neu-accent)"],
    ["warn", "caution", "var(--neu-warn)"],
    ["bad", "danger", "var(--neu-bad)"],
  ] as const)("maps tone %s to badge level %s and --neu-tone", (tone, level, colour) => {
    const html = renderToStaticMarkup(<Callout title="Bioload" badge="42 %" tone={tone}>body</Callout>);
    expect(html).toContain(`data-level="${level}"`);
    expect(html).toContain(`--neu-tone:${colour}`);
    expect(html).toContain("data-callout");
    expect(html).toContain("42 %");
  });
});

describe("zoneStock", () => {
  it("groups top, middle, bottom, combined and all", () => {
    const stock = ["Top", "Middle", "Mid/Bottom", "bottom", "all", ""].map((swimZone) => ({ species: swimZone, fish: { swimZone } }));
    const zones = zoneStock(stock);
    expect(zones.top.map((s) => s.species)).toEqual(["Top", "all"]);
    expect(zones.mid.map((s) => s.species)).toEqual(["Middle", "Mid/Bottom", "all"]);
    expect(zones.bottom.map((s) => s.species)).toEqual(["Mid/Bottom", "bottom", "all"]);
  });
});

describe("TankStage", () => {
  it("renders the two callout columns around the centre", () => {
    const html = renderToStaticMarkup(<TankStage left="L" centre="C" right="R" />);
    expect(html).toContain("data-tank-stage");
    expect(html).toMatch(/data-stage-col="left"[^>]*>L<\/div><div[^>]*>C<\/div><div data-stage-col="right"[^>]*>R<\/div><\/div>$/);
  });
});
