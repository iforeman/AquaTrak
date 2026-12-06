import { describe, it, expect } from "vitest";
import App from "./App.tsx?raw";
import { MODULES } from "./components/ModuleBar";
import hub from "./screens/ToolsHub.tsx?raw";

const routePaths = [...App.matchAll(/<Route\s+path="([^"]+)"\s+element=\{/g)].map((m) => m[1]);

describe("13-modifications-03 (part 1)", () => {
  it("App routes the Fertiliser tool, the Calculators tool and the per-aquarium report", () => {
    expect(routePaths).toEqual(
      expect.arrayContaining(["/tools/fertiliser", "/tools/calculators", "/tank/:id/report"]),
    );
  });

  it("the Tools hub shows the Fertiliser and Calculators links", () => {
    expect(MODULES.some((m) => m.to === "/tools")).toBe(true);
    expect(hub).toContain("to: '/tools/fertiliser', label: 'Fertiliser'");
    expect(hub).toContain("to: '/tools/calculators', label: 'Calculators'");
  });
});
