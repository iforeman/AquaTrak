import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { Aquascape, hitTest } from "./Aquascape";

function renderScreen(url: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/tank/:id/scape" element={<Aquascape />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Aquascape screen (mount smoke)", () => {
  it("renders its loading screen without throwing", () => {
    const html = renderScreen("/tank/1/scape");
    expect(typeof html).toBe("string");
    expect(html.length).toBeGreaterThan(0);
  });
});

describe("hitTest (canvas pixels)", () => {
  const dims = { w: 100, d: 40, h: 40 };
  const rock = { id: "r", t: "rock" as const, kind: "seiryu", x: 50, layer: 2 as const, s: 1, flip: false };

  it("finds the item under its own drawn centre", () => {
    expect(hitTest([rock], 450, 490, dims)?.id).toBe("r");
  });

  it("misses empty water, and the front layer wins an overlap", () => {
    expect(hitTest([rock], 100, 100, dims)).toBeNull();
    const back = { ...rock, id: "b", layer: 0 as const, s: 3 };
    expect(hitTest([back, rock], 450, 490, dims)?.id).toBe("r");
  });
});
