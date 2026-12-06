import { describe, it, expect, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { PlantTankPanel, plantVerdict } from "./PlantTankPanel";
import { useUIStore } from "../../state/ui";
import plantPanelSrc from "./PlantTankPanel.tsx?raw";

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("plantVerdict", () => {
  it("suits when the plant fits the tank", () => {
    expect(plantVerdict(true, "Tank A")).toBe("Suits Tank A");
  });

  it("flags a plant that wants more light or CO2", () => {
    expect(plantVerdict(false, "Tank A")).toBe(
      "Needs more light or CO₂ than Tank A has",
    );
  });
});

describe("PlantTankPanel (no tank selected)", () => {
  beforeEach(() => useUIStore.getState().setSelectedTankId(null));

  it("prompts to pick a tank when selectedTankId is null", () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client()}>
        <MemoryRouter>
          <PlantTankPanel name="Java Fern" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(html).toContain("Pick a tank");
  });
});

describe("PlantTankPanel (raw source)", () => {
  it("uses the UI store's selectedTankId, never activeTankId", () => {
    expect(plantPanelSrc).toContain("selectedTankId");
    expect(plantPanelSrc).not.toContain("activeTankId");
  });
});
