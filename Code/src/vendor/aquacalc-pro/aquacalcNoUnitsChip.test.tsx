import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AquaCalcPro } from "./AquaCalcPro";
import src from "./AquaCalcPro.tsx?raw";
import vendored from "./VENDORED.md?raw";

describe("AquaCalc Pro has no units chip (20-issues-01)", () => {
  it("the header has only the title and the close button", () => {
    for (const [len, vol] of [["cm", "L"], ["inch", "US Gal"]] as const) {
      const html = renderToStaticMarkup(<AquaCalcPro lenUnit={len} volUnit={vol} onClose={() => {}} />);
      const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";
      expect(header).toContain("AquaCalc Pro");
      expect(header).toContain('aria-label="Close"');
      expect(header).not.toContain(`${len} / ${vol}`);
      expect(header).not.toContain("ac-chip");
    }
  });

  it("the source no longer paints {lenUnit} / {volUnit}, and VENDORED.md records the edit", () => {
    expect(src).not.toContain("{lenUnit} / {volUnit}");
    expect(vendored).toContain("units chip");
  });
});
