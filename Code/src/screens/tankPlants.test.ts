import { describe, it, expect } from "vitest";
import tankPlants from "./TankPlants.tsx?raw";
import app from "../App.tsx?raw";

describe("TankPlants (look)", () => {
  it("lists the tank's plant stock and links each specimen to the Aquadex", () => {
    expect(tankPlants).toContain("plantStockRepo.listByTank");
    expect(tankPlants).toContain('to="/plants"');
    expect(tankPlants).toContain("/aquadex/");
  });

  it("does not fit, search or add inline — that work lives on the Aquadex", () => {
    expect(tankPlants).not.toContain("plantSuits");
    expect(tankPlants).not.toContain("setSearch");
    expect(tankPlants).not.toContain("plantStockRepo.add");
  });

  it("registers the plants tab at /tank/:id/plants, not the retired /plants/:id", () => {
    expect(app).toContain("/tank/:id/plants");
    expect(app).not.toContain('/plants/:id');
  });
});
