import { describe, it, expect } from "vitest";
import addTankDialog from "./AddTankDialog.tsx?raw";

describe("AddTankDialog launches AquaCalc Pro", () => {
  it("imports the AquaCalc Pro panel", () => {
    expect(addTankDialog).toContain("AquaCalcPro");
  });

  it("keeps none of the retired catalogue path", () => {
    expect(addTankDialog).not.toContain("searchTanks");
    expect(addTankDialog).not.toContain("Catalogue");
    expect(addTankDialog).not.toContain("tankVolume");
  });
});
