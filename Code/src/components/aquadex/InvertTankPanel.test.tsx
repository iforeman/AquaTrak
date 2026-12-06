import { describe, it, expect, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { InvertTankPanel } from "./InvertTankPanel";
import { useUIStore } from "../../state/ui";
import invertPanelSrc from "./InvertTankPanel.tsx?raw";

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("InvertTankPanel (no tank selected)", () => {
  beforeEach(() => useUIStore.getState().setSelectedTankId(null));

  it("prompts to pick a tank when selectedTankId is null", () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client()}>
        <MemoryRouter>
          <InvertTankPanel name="Stomatella" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(html).toContain("Pick a tank");
  });
});

describe("InvertTankPanel (raw source)", () => {
  it("uses the UI store's selectedTankId, never activeTankId", () => {
    expect(invertPanelSrc).toContain("selectedTankId");
    expect(invertPanelSrc).not.toContain("activeTankId");
  });
});
