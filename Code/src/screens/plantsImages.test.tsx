// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

vi.mock("../lib/repos/plantStock", () => ({
  plantStockRepo: { listByTank: async () => [{ plant_id: "Java Fern", qty: 3 }] },
}));
vi.mock("../lib/catalog", () => ({ plantCatalog: async () => [] }));
vi.mock("../components/PlantImage", () => ({
  PlantImage: ({ name }: { name: string }) => <img data-testid="plant-image" alt={name} />,
}));

import TankPlants from "./TankPlants";

describe("TankPlants screen", () => {
  afterEach(cleanup);

  it("renders a PlantImage thumbnail on each plant row", async () => {
    render(
      <MemoryRouter initialEntries={["/tank/t1/plants"]}>
        <Routes>
          <Route path="/tank/:id/plants" element={<TankPlants />} />
        </Routes>
      </MemoryRouter>,
    );
    const img = await screen.findByTestId("plant-image");
    expect(img.getAttribute("alt")).toBe("Java Fern");
    expect(screen.getByText("3 stems")).toBeTruthy();
  });
});
