import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CompatMatrix from "./CompatMatrix";
import { checkPair } from "../lib/compatibility";
import type { FishSpecies } from "../lib/catalog";

const fish = (name: string, extra: Partial<FishSpecies> = {}) =>
  ({
    name, maxSizeCm: 4, tempMinC: 22, tempMaxC: 26, phMin: 6.5, phMax: 7.5,
    temperament: "peaceful", isPredator: false, isFinNipper: false, ...extra,
  }) as FishSpecies;

const SYMBOL = { ok: "✓", warn: "!", bad: "✕", unknown: "?" } as const;

describe("CompatMatrix (T60 look)", () => {
  const a = fish("Neon");
  const b = fish("Pike", { maxSizeCm: 60, isPredator: true, temperament: "aggressive" });
  const html = renderToStaticMarkup(<CompatMatrix species={[a, b]} />);

  it("renders the pair's verdict as a neu-chip with its symbol", () => {
    const level = checkPair(a as never, b as never).level as keyof typeof SYMBOL;
    expect(level).not.toBe("ok"); // sanity: the fixture is a clash
    expect(html).toContain(`>${SYMBOL[level]}</span>`);
    expect(html).toMatch(new RegExp(`neu-chip text-\\[var\\(--neu-${level === "unknown" ? "text-muted" : level}\\)\\]`));
  });

  it("sits in a scrolling pressed well with a sticky first column", () => {
    expect(html).toContain("neu-pressed rounded-[28px] p-3 overflow-x-auto");
    expect(html).toContain('class="sticky left-0');
  });
});
