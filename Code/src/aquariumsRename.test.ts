import { describe, it, expect } from "vitest";
import moduleBar from "./components/ModuleBar.tsx?raw";
import myTanks from "./screens/MyTanks.tsx?raw";

describe("screens renamed to Aquariums", () => {
  it("no screen still says \"My Tanks\"", () => {
    expect(moduleBar).not.toContain("My Tanks");
    expect(myTanks).not.toContain("My Tanks");
  });

  it("the module label reads \"Aquariums\"", () => {
    expect(moduleBar).toContain("label: 'Aquariums'");
  });

  it("MyTanks renders the \"Aquariums\" and \"Aquarium\" words as labels", () => {
    expect(myTanks).toContain('title="Aquariums"');
    expect(myTanks).toMatch(/>\s*Aquarium\s*</);
  });
});
