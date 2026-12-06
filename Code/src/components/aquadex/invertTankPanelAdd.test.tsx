// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";

const add = vi.fn();
const remove = vi.fn();
const listByTank = vi.fn();

vi.mock("../../lib/repos/stock", () => ({
  stockRepo: {
    add: (...a: unknown[]) => add(...a),
    remove: (...a: unknown[]) => remove(...a),
    listByTank: (...a: unknown[]) => listByTank(...a),
  },
}));
vi.mock("../../lib/repos/tanks", () => ({ tanksRepo: { get: async () => ({ id: "t1", name: "Reef" }) } }));
vi.mock("../../lib/repos/lookups", () => ({
  removalReasonsRepo: { list: async () => [] },
  expenseCategoriesRepo: { list: async () => [] },
}));
vi.mock("../../lib/repos/suppliers", () => ({ suppliersRepo: { list: async () => [] } }));

import { InvertTankPanel } from "./InvertTankPanel";
import { useUIStore } from "../../state/ui";

describe("InvertTankPanel (tank selected)", () => {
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

  it("shows the Add form with the no-compatibility note", async () => {
    render(<InvertTankPanel name="Stomatella" />);
    expect(await screen.findByText("Add to Reef")).toBeTruthy();
    expect(screen.getByText("Quantity")).toBeTruthy();
    expect(screen.getByText(/No compatibility data/)).toBeTruthy();
    expect(screen.queryByText(/Pick a tank/)).toBeNull();
  });

  it("Add calls stockRepo.add with the tank, name and quantity", async () => {
    render(<InvertTankPanel name="Stomatella" />);
    fireEvent.click(await screen.findByText("Add to Reef"));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(add).toHaveBeenCalledWith("t1", "Stomatella", 1, undefined);
  });

  it("Remove then Confirm remove calls stockRepo.remove for the owned quantity", async () => {
    listByTank.mockResolvedValue([{ fish_id: "Stomatella", qty: 3 }]);
    render(<InvertTankPanel name="Stomatella" />);
    expect(await screen.findByText("3 in Reef")).toBeTruthy();
    fireEvent.click(screen.getByText("Remove"));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByText("Confirm remove"));
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    expect(remove).toHaveBeenCalledWith("t1", "Stomatella", expect.objectContaining({ qty: 3 }));
  });
});
