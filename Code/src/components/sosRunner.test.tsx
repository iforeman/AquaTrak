import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import SosRunner, { SosResultCard } from "./SosRunner";
import type { Bundle } from "../lib/sos";

const BUNDLE: Bundle = {
  start: "q1",
  flow: { q1: { text: "Are fish gasping?", options: [{ label: "Yes", result: "r1" }, { label: "No", result: "r1" }] } },
  results: {
    r1: {
      verdict: "Low oxygen",
      steps: ["Add an airstone", "Lower the temperature"],
      not_do: ["Don't add more fish"],
      confidence: "Likely",
      why: "Warm water holds less oxygen",
      followup: "Test ammonia",
    },
  },
};

describe("SosRunner (T44)", () => {
  it("renders Question 1, its options, Back and Restart", () => {
    const html = renderToStaticMarkup(<SosRunner bundle={BUNDLE} />);
    expect(html).toContain("Question 1");
    expect(html).toContain("Are fish gasping?");
    expect(html).toContain("Yes");
    expect(html).toContain("No");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Back<\/button>/);
    expect(html).toContain("Restart");
  });

  it("renders every result-card section with the first step as Do this first", () => {
    const html = renderToStaticMarkup(<SosResultCard r={BUNDLE.results.r1!} onBack={() => {}} onRestart={() => {}} />);
    for (const t of ["Low oxygen", "Do this first", "Add an airstone", "Then", "Lower the temperature",
      "What not to do", "How sure are we?", "Why this happens", "If that doesn’t fix it", "Test ammonia", "Back", "Restart"]) {
      expect(html).toContain(t);
    }
    expect(html.indexOf("Add an airstone")).toBeLessThan(html.indexOf("Then"));
  });
});

describe("SosResultCard guide + review banner (T45)", () => {
  it("shows the dosing banner and guide sections when present", () => {
    const r = {
      ...BUNDLE.results.r1!,
      reviewNote: "No exact dose.",
      guide: [{ heading: "Stop it happening again", paragraphs: ["Keep it cool"], items: ["Weekly test"] }],
    };
    const html = renderToStaticMarkup(<SosResultCard r={r} onBack={() => {}} onRestart={() => {}} />);
    for (const t of ["Check dosing with a vet / product label", "Stop it happening again", "Keep it cool", "Weekly test"]) {
      expect(html).toContain(t);
    }
  });

  it("shows no banner without a reviewNote", () => {
    const html = renderToStaticMarkup(<SosResultCard r={BUNDLE.results.r1!} onBack={() => {}} onRestart={() => {}} />);
    expect(html).not.toContain("Check dosing");
  });
});

describe("SosResultCard type link (T47)", () => {
  it("links to the type section when given a link, and not otherwise", () => {
    const r = BUNDLE.results.r1!;
    const withLink = renderToStaticMarkup(<SosResultCard r={r} link="#hair-algae-aquarium" onBack={() => {}} onRestart={() => {}} />);
    expect(withLink).toContain('href="#hair-algae-aquarium"');
    expect(withLink).toContain("Read the full guide for this type");
    const without = renderToStaticMarkup(<SosResultCard r={r} onBack={() => {}} onRestart={() => {}} />);
    expect(without).not.toContain("Read the full guide");
  });
});
