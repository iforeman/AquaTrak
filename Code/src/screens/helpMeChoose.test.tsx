import { describe, it, expect } from "vitest";
import { volumeOption, desc } from "./HelpMeChoose";

describe("HelpMeChoose units", () => {
  it("labels a size in the chosen unit once, with litres beneath", () => {
    expect(volumeOption(100, "L")).toEqual({ label: "100 L", sub: "" });
    expect(volumeOption(100, "usgal")).toEqual({ label: "26.42 US gal", sub: "100 L" });
  });
  it("gives the heater advice in the chosen temperature unit", () => {
    expect(desc("heater", "C")).toContain("24 °C–26 °C");
    expect(desc("heater", "F")).toContain("75.2 °F–78.8 °F");
  });
});

describe("HelpMeChoose selection (T66)", () => {
  it("marks the chosen tank size and unit with aria-pressed", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { MemoryRouter } = await import("react-router-dom");
    const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
    const { default: HelpMeChoose } = await import("./HelpMeChoose");
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}><MemoryRouter><HelpMeChoose /></MemoryRouter></QueryClientProvider>,
    );
    expect(html.match(/aria-pressed="true"/g)?.length).toBeGreaterThanOrEqual(2); // a size + the unit
    expect(html).toContain('aria-pressed="false"');
  });
});
