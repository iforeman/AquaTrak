// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";

const add = vi.fn();
const remove = vi.fn();
const listByTank = vi.fn();

vi.mock("../../lib/repos/plantStock", () => ({
  plantStockRepo: {
    add: (...a: unknown[]) => add(...a),
    remove: (...a: unknown[]) => remove(...a),
    listByTank: (...a: unknown[]) => listByTank(...a),
  },
}));
vi.mock("../../lib/repos/tanks", () => ({
  tanksRepo: {
    get: async () => ({ id: "t1", name: "Reef" }),
    getPlantConfig: async () => ({ light: "Low", co2: false }),
    setPlantConfig: async () => undefined,
  },
}));
vi.mock("../../lib/catalog", () => ({ plantCatalog: async () => [] }));
vi.mock("../../lib/repos/lookups", () => ({
  removalReasonsRepo: { list: async () => [] },
  expenseCategoriesRepo: { list: async () => [] },
}));
vi.mock("../../lib/repos/suppliers", () => ({ suppliersRepo: { list: async () => [] } }));

import { PlantTankPanel } from "./PlantTankPanel";
import { useUIStore } from "../../state/ui";

describe("PlantTankPanel add / remove", () => {
  beforeEach(() => {
    add.mockReset().mockResolvedValue(undefined);
    remove.mockReset().mockResolvedValue(undefined);
    listByTank.mockReset().mockResolvedValue([]);
    useUIStore.getState().setSelectedTankId("t1");
  });
  afterEach(() => {
    cleanup();
    useUIStore.getState().setSelectedTankId(null);
  });

  it("Add calls plantStockRepo.add with the tank, name and stems", async () => {
    render(<PlantTankPanel name="Java Fern" />);
    fireEvent.click(await screen.findByText("Add to Reef"));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(add).toHaveBeenCalledWith("t1", "Java Fern", 1, undefined);
  });

  it("Remove then Confirm remove calls plantStockRepo.remove for the owned stems", async () => {
    listByTank.mockResolvedValue([{ plant_id: "Java Fern", qty: 2 }]);
    render(<PlantTankPanel name="Java Fern" />);
    expect(await screen.findByText("2 in Reef")).toBeTruthy();
    fireEvent.click(screen.getByText("Remove"));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByText("Confirm remove"));
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    expect(remove).toHaveBeenCalledWith("t1", "Java Fern", expect.objectContaining({ qty: 2 }));
  });
});
