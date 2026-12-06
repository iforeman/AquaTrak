import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { StripKits, KitCard } from "./StripKits";
import { DEFAULT_KITS } from "@/lib/repos/stripKits";

function renderScreen(url: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/water/kits" element={<StripKits />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("StripKits screen (mount smoke)", () => {
  it("renders its loading screen without throwing", () => {
    const html = renderScreen("/water/kits");
    expect(typeof html).toBe("string");
    expect(html.length).toBeGreaterThan(0);
    expect(html).toContain("Loading test kits");
  });

  it("a kit card shows a swatch per value step and a Save button that starts disabled", () => {
    const client = new QueryClient();
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <KitCard kit={DEFAULT_KITS[0]!} isActive={false} onSetActive={() => {}} />
      </QueryClientProvider>,
    );
    expect(html).toContain("Freshwater 6-in-1");
    expect(html).toContain("Make active");
    expect(html).toContain('aria-label="ammonia at 0.25"');
    expect(html).toContain('value="#f7dca0"');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Save colours<\/button>/);
  });
});
