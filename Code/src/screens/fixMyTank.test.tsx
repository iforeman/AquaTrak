import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { FixMyTank } from "./FixMyTank";

function renderScreen(url: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/tank/:id/fix" element={<FixMyTank />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("FixMyTank screen (mount smoke)", () => {
  it("renders its loading screen without throwing", () => {
    const html = renderScreen("/tank/1/fix");
    expect(typeof html).toBe("string");
    expect(html).toContain("Loading tank data");
  });
});
