import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Stock, { SexesLine } from "./Stock";

describe("Stock screen (mount smoke)", () => {
  it("renders the photo-ID section without throwing", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/stock/t1"]}>
          <Routes>
            <Route path="/stock/:id" element={<Stock />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(html).toContain("Identify by Photo");
    expect(html).toContain("Simulate Addition");
  });

  it("Find-me-fish options read the planner's [value, label] pairs", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/stock/t1"]}>
          <Routes>
            <Route path="/stock/:id" element={<Stock />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(html).toContain('<option value="soft">Soft &amp; acidic</option>');
    expect(html).toContain('<option value="balanced"');
    expect(html).toContain(">Keep it simple</option>");
    expect(html).toContain("Safe for shrimp");
    expect(html.match(/<option value="any"/g)).toHaveLength(1);
  });
});

describe("SexesLine (sexes on a stock row)", () => {
  it("renders '♂ m · ♀ f · n unsexed' when a side is set", () => {
    const html = renderToStaticMarkup(
      <SexesLine qty={6} maleQty={2} femaleQty={3} />,
    );
    expect(html).toContain("♂ 2 · ♀ 3 · 1 unsexed");
  });

  it("shows nothing when neither side is set", () => {
    const html = renderToStaticMarkup(<SexesLine qty={4} maleQty={null} femaleQty={null} />);
    expect(html).toBe("");
  });
});
