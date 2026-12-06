import { describe, it, expect } from "vitest";
import { mergeStripRead, tempInputToC } from "./WaterTest";
import WaterTest from "./WaterTest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";

describe("mergeStripRead", () => {
  it("fills read pads, keeps typed values for unread pads and other fields", () => {
    const prev = { ammonia: "", nitrite: "", nitrate: "", ph: "", kh: "", gh: "9", temp: "25" };
    const out = mergeStripRead(prev, { ammonia: 0.25, nitrite: 0, nitrate: 20, ph: 7.2, kh: 4, gh: null });
    expect(out).toEqual({ ammonia: "0.25", nitrite: "0", nitrate: "20", ph: "7.2", kh: "4", gh: "9", temp: "25" });
  });
});

describe("tempInputToC", () => {
  it("converts a °F entry to the stored °C and leaves °C, blank and junk alone", () => {
    expect(tempInputToC("77", "F")).toBe("25");
    expect(tempInputToC("25.5", "C")).toBe("25.5");
    expect(tempInputToC("", "F")).toBe("");
    expect(tempInputToC("warm", "F")).toBe("warm");
  });
});

describe("Log Water Test: Regular tests first (25-issues-06)", () => {
  it("shows the default Regular tests as inputs and the Ad-Hoc ones as Add buttons", () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/tank-1"]}>
          <Routes>
            <Route path="/:id" element={<WaterTest />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(html).not.toContain("More tests");
    expect(html).toMatch(/<label for="nitrate">Nitrate<\/label><\/th><td[^>]*><input id="nitrate"[^>]*name="nitrate"/);
    expect(html).toMatch(/<input id="co2"[^>]*\/>(<div[^>]*>.*?<\/div>)?<\/td><td[^>]*>ppm<\/td><td[^>]*>25–35 ppm<\/td>/);
    expect(html).toContain("Target: 10–25 ppm");
    expect(html).not.toContain('id="iron"');
    expect(html).toContain("+ Iron");
    expect(html).toContain("+ GH");
    expect(html).toContain('aria-label="Date and time"');
    expect(html).toContain("Fertilizer Dosed");
    expect(html).toContain('aria-label="Water test readings"');
    expect(html).toContain("Past tests");
  });
});
