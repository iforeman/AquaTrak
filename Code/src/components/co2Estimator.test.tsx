import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Co2EstimatorView } from "./Co2Estimator";

describe("Co2EstimatorView", () => {
  it("shows the start and guide bubbles-per-minute for a 60 L tank", () => {
    const html = renderToStaticMarkup(
      <Co2EstimatorView litres={60} volumeText="60 L" ppm={null} />,
    );
    expect(html).toContain("30 bubbles/min");
    expect(html).toContain("96 bubbles/min");
  });

  it("prompts to set the tank size when the volume is 0", () => {
    const html = renderToStaticMarkup(
      <Co2EstimatorView litres={0} volumeText="" ppm={null} />,
    );
    expect(html).toContain("Set this tank");
    expect(html).toContain("size to get an estimate.");
  });

  it("flags a 45 ppm reading as too high", () => {
    const html = renderToStaticMarkup(
      <Co2EstimatorView litres={60} volumeText="60 L" ppm={45} />,
    );
    expect(html).toContain("Too high");
  });
});
