import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SectionTitle } from "./sectionTitle";
import { DialogFooter, DialogHeader } from "./dialog";
import dialogSrc from "./dialog.tsx?raw";

describe("SectionTitle (T147)", () => {
  const html = renderToStaticMarkup(<SectionTitle>Basics</SectionTitle>);
  it("is an h3 that spans a grid row, muted, upper case", () => {
    expect(html).toMatch(/^<h3 data-section-title="true" class="[^"]*">Basics<\/h3>$/);
    for (const c of ["neu-heading", "col-span-full","uppercase", "font-bold", "text-xs", "text-[var(--neu-text-muted)]", "first:mt-0"]) {
      expect(html).toContain(c);
    }
  });
});

describe("AquaTrak dialog (T147)", () => {
  it("header: hairline underneath, room for the close button", () => {
    const html = renderToStaticMarkup(<DialogHeader>Title</DialogHeader>);
    expect(html).toContain('data-slot="dialog-header"');
    expect(html).toContain("border-b");
    expect(html).toContain("pr-12");
  });

  it("footer: a bar in the well colour across the bottom", () => {
    const html = renderToStaticMarkup(<DialogFooter>Save</DialogFooter>);
    expect(html).toContain("border-t");
    expect(html).toContain("bg-[var(--neu-well-bg,var(--neu-surface))]");
    expect(html).toContain("-mx-5 -mb-5");
  });

  it("content radius and padding follow the style; the close button is 44 px", () => {
    expect(dialogSrc).toContain("neu-raised rounded-[var(--neu-radius-lg)] p-5");
    expect(dialogSrc).not.toContain("rounded-[28px]");
    expect(dialogSrc).toContain('className="absolute top-3 right-3 size-11 p-0"');
    expect(dialogSrc).toContain("font-heading text-lg leading-tight font-bold");
  });
});
