import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import app from "../App.tsx?raw";
import equipment from "./Equipment.tsx?raw";
import tankDashboard from "./TankDashboard.tsx?raw";
import { LiveMultiplierView } from "../components/equipment/LiveMultiplier";

const screens = import.meta.glob("/src/screens/*.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

describe("filtration is ordinary equipment (20-issues-01)", () => {
  it("there is no Filtration route, page or panel", () => {
    expect(app).not.toContain("/filtration");
    expect(Object.keys(screens)).not.toContain("/src/screens/FiltrationSetup.tsx");
    expect(equipment).not.toMatch(/FiltrationSetup|aria-label="Filtration"/);
  });

  it("the Equipment screen shows the tank's Live multiplier line, and refreshes the dashboard's after a change", () => {
    expect(equipment).toMatch(/import \{ LiveMultiplier \} from ['"]\.\.\/components\/equipment\/LiveMultiplier['"]/);
    expect(equipment).toContain("{tank ? <LiveMultiplier tank={tank} rows={rows} /> : null}");
    expect(equipment).toContain("queryClient.invalidateQueries({ queryKey: ['filtration'] })");
  });

  it("the Live multiplier line: label, popup tooltip, the value, and a hint with no filter", () => {
    const html = renderToStaticMarkup(<LiveMultiplierView multiplier={1.234} hasFilter={false} />);
    expect(html).toContain("Live multiplier");
    expect(html).toContain('aria-label="Live multiplier: The Live multiplier is how much extra stock');
    expect(html).toContain("×1.23");
    expect(html).toContain("add a filter to raise it");
    expect(renderToStaticMarkup(<LiveMultiplierView multiplier={1.15} hasFilter />)).not.toContain("add a filter");
  });

  it("the dashboard's equipment tile says Live multiplier, with the same tooltip", () => {
    expect(tankDashboard).not.toContain("Filtration ×");
    expect(tankDashboard).toMatch(/Live multiplier <InfoTip text=\{LIVE_MULTIPLIER_HELP\} label="Live multiplier:" \/> ×\{/);
  });
});
