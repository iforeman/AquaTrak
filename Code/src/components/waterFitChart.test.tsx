import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import WaterFitChart, {
  type WaterFitSpecies,
  type WaterFitReading,
} from "./WaterFitChart";

const species: WaterFitSpecies[] = [
  { name: "Neon Tetra", phMin: 6, phMax: 8, tempMinC: 20, tempMaxC: 26 },
  { name: "Goldfish", phMin: 7.5, phMax: 9, tempMinC: 18, tempMaxC: 30 },
];
const latest: WaterFitReading = { ph: 7, temperature: 25 };

describe("WaterFitChart (look)", () => {
  const html = renderToStaticMarkup(
    <WaterFitChart species={species} latest={latest} average={null} />,
  );

  it("shows both parameter titles", () => {
    expect(html).toContain("pH");
    expect(html).toContain("Temperature (°C)");
  });

  it("renders the Latest / Average switch in a neu-inset control", () => {
    expect(html).toContain("neu-inset");
    expect(html).toContain("Latest");
    expect(html).toContain("Average");
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it("lists the out-of-range species under a muted note", () => {
    expect(html).toContain("Outside the range:");
    expect(html).toContain("Outside the range: Goldfish");
  });
});
