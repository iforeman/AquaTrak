import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { TankCards } from "./OtherTanks";
import type { Tank } from "../lib/types";

const tank = (id: string, name: string, litres: number | null) => ({ id, name, vol_total_litres: litres }) as Tank;

const render = (tanks: Tank[]) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <TankCards tanks={tanks} currentId="b" />
    </MemoryRouter>,
  );

describe("TankCards", () => {
  const html = render([tank("a", "Reef", 120), tank("b", "Quarantine", null)]);
  const cards = html.match(/<a [^>]*>.*?<\/a>/g)!;

  it("renders a linked card per tank with its volume when known", () => {
    expect(cards).toHaveLength(2);
    expect(cards[0]).toContain('href="/tank/a"');
    expect(cards[0]).toContain("Reef");
    expect(cards[0]).toContain("120");
    expect(cards[1]).toContain('href="/tank/b"');
  });

  it("numbers the cards", () => {
    expect(cards[0]).toContain("01");
    expect(cards[1]).toContain("02");
  });

  it("marks only the current tank", () => {
    expect(cards[0]).not.toContain("aria-current");
    expect(cards[0]).not.toContain("Viewing");
    expect(cards[1]).toContain('aria-current="page"');
    expect(cards[1]).toContain("Viewing");
  });

  it("shows with one tank and hides with none", () => {
    expect(render([tank("b", "Reef", 120)])).toContain("Viewing");
    expect(render([])).toBe("");
  });
});
