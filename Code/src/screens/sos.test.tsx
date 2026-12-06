import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { Sos } from "./Sos";

function renderScreen(url: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/sos/:kind" element={<Sos />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Sos screen (mount smoke)", () => {
  it("renders the tank tree's entry question and the tree switch", () => {
    const html = renderScreen("/sos/tank");
    expect(html).toContain("Question 1");
    expect(html).toContain('href="/sos/tank"');
    expect(html).toContain('href="/sos/axolotl"');
  });

  it("renders the axolotl tree", () => {
    expect(renderScreen("/sos/axolotl")).toContain("Question 1");
  });

  it("shows a not-found message for an unknown kind", () => {
    expect(renderScreen("/sos/nope")).toContain("No SOS tree");
  });
});
