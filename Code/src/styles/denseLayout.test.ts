import { describe, it, expect } from "vitest";

const UPTO = "T255.2";
const PARTS: [string, string[]][] = [
  ["T246", ["components/HubPage"]],
  ["T247", ["screens/Logbook"]],
  ["T248", ["screens/Equipment"]],
  ["T249", ["screens/Care"]],
  ["T250", ["screens/Supplies"]],
  ["T251.1", ["screens/WaterTest", "screens/CycleCoach", "screens/FixMyTank"]],
  ["T251.2", ["screens/Fertiliser", "screens/Calculators", "screens/TapWater", "screens/StripKits"]],
  ["T252.1", ["screens/MyTanks", "screens/Stock", "screens/TankPlants"]],
  ["T252.2", ["screens/TankDashboard", "screens/EditTank", "screens/Aquascape", "screens/TankScanReview"]],
  ["T253", ["screens/Aquadex"]],
  ["T254.1", ["screens/Diagnose", "screens/TankSize", "screens/CompatChecker", "screens/HelpMeChoose", "screens/Sos", "screens/Algae"]],
  ["T254.2", ["screens/Tutorial", "screens/HelpMap"]],
  ["T255.1", ["screens/Budget", "screens/FinanceOverview", "screens/FinanceReports", "screens/Invoices", "screens/Suppliers", "screens/Customers"]],
  ["T255.2", ["screens/Settings", "components/breeding/BreedingDashboard", "components/breeding/ProjectDetailView"]],
];
const sources = import.meta.glob(["../screens/*.tsx", "../components/*.tsx", "../components/breeding/*.tsx"], {
  query: "?raw", import: "default", eager: true,
}) as Record<string, string>;

describe("dense layout (37-dense-01)", () => {
  for (const [, files] of PARTS.slice(0, PARTS.findIndex(([p]) => p === UPTO) + 1)) {
    it.each(files)("%s uses the shared page layout", (file) => {
      const src = sources[`../${file}.tsx`];
      expect(src, file).toBeTruthy();
      expect(src).toContain("<FluidContainer");
      expect(src).toContain("<PageHeader");
      for (const line of src!.split("\n").filter((l) => !/DialogContent/.test(l))) {
        expect(line).not.toMatch(/container mx-auto|max-w-(?:[2-7]xl|screen)[^"]*mx-auto|mx-auto[^"]*max-w-(?:[2-7]xl|screen)/);
      }
    });
  }
});
