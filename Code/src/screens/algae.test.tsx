import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { Algae } from "./Algae";

function renderScreen(url: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/algae" element={<Algae />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Algae screen (mount smoke)", () => {
  it("renders the decision tree's entry question, the hub, and the type list without throwing", () => {
    const html = renderScreen("/algae");
    expect(typeof html).toBe("string");
    expect(html.length).toBeGreaterThan(0);
    expect(html).toContain("Question 1");
    expect(html).toContain("Algae types (A–Z)");
    expect(html).toContain('id="black-beard-algae"');
  });
});
