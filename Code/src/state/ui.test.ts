import { describe, it, expect, beforeEach } from "vitest";
import { useUIStore } from "./ui";

describe("ui store", () => {
  beforeEach(() => {
    useUIStore.setState({ selectedTankId: null });
  });

  it("setSelectedTankId updates the store", () => {
    expect(useUIStore.getState().selectedTankId).toBeNull();

    useUIStore.getState().setSelectedTankId("tank-42");
    expect(useUIStore.getState().selectedTankId).toBe("tank-42");

    useUIStore.getState().setSelectedTankId(null);
    expect(useUIStore.getState().selectedTankId).toBeNull();
  });
});
