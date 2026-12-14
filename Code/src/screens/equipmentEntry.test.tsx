import { describe, it, expect } from "vitest";
import { MODULES, activeModule } from "../components/ModuleBar";
import app from "../App.tsx?raw";
import storeroom from "./Storeroom.tsx?raw";
import supplies from "./Supplies.tsx?raw";
import myTanks from "./MyTanks.tsx?raw";

describe("Equipment entry points", () => {
  it("has its own module tile right after Aquariums, routed to /equipment", () => {
    expect(MODULES[1]!.to).toBe("/tanks");
    expect(MODULES[2]).toMatchObject({ to: "/equipment", label: "Equipment" });
    expect(activeModule("/equipment")).toBe("/equipment");
    expect(app).toContain('<Route path="/equipment" element={<Equipment scope="all" />} />');
    expect(app).toContain('<Route path="/tank/:id/equipment" element={<Equipment />} />');
  });

  it("is a tab on the Aquariums screen, for the selected aquarium or all of them", () => {
    expect(myTanks).toContain("aria-selected={activeTab === 'equipment'}");
    expect(myTanks).toMatch(/>\s*Equipment\s*<\/button>/);
    expect(myTanks).toContain("<Equipment tankId={selectedTankId} />");
    expect(myTanks).toContain('<Equipment scope="all" embedded />');
  });

  it("backs the Storeroom and the Pantry", () => {
    expect(storeroom).toContain('<Equipment scope="storeroom" />');
    expect(supplies).toContain('<Equipment scope="pantry" />');
  });

  it("drops the old LocationSelect (PlaceSelect replaces it)", () => {
    expect(Object.keys(import.meta.glob("../components/equipment/LocationSelect.tsx"))).toEqual([]);
  });
});
