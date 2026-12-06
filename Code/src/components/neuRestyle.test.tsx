import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { NeuDial } from "./NeuDial";
vi.mock("../hooks/useTanks", () => ({ useTanks: () => ({ data: [] }) }));
vi.mock("../hooks/useTankSummary", () => ({ useTankSummary: () => null }));
const { default: Shell } = await import("./Shell");

describe("NeuDial (T58)", () => {
  it("labels the value for screen readers and shows it in the centre", () => {
    const html = renderToStaticMarkup(<NeuDial value={72} label="Bioload" tone="ok" />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Bioload: 72%"');
    expect(html).toContain(">72%<");
    expect(html).toContain("var(--neu-ok) 72%");
  });

  it("clamps the arc at 100% but keeps the real value in the text", () => {
    const html = renderToStaticMarkup(<NeuDial value={130} label="Bioload" tone="bad" />);
    expect(html).toContain("var(--neu-bad) 100%");
    expect(html).toContain('aria-label="Bioload: 130%"');
  });

  it("sizes from the size prop", () => {
    expect(renderToStaticMarkup(<NeuDial value={0} label="x" tone="warn" size={200} />)).toContain(
      "width:200px;height:200px",
    );
  });
});

describe("Shell nav (T56)", () => {
  it("routes through the module bar and tank rail with one active link", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/"]}>
        <Shell />
      </MemoryRouter>,
    );
    const current = html.match(/<a[^>]*aria-current="page"[^>]*>.*?<\/a>/g) ?? [];
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('href="/"');
    expect(html).toContain('aria-label="Modules"');
    expect(html).toContain('aria-label="Tank summary"');
    expect(html).toContain('role="status"');
    expect(html).toContain("grid-cols-[minmax(0,1fr)]");
    expect(html).not.toContain("w-60");
    expect(html).not.toContain("Menu");
  });
});
