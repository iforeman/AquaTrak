import { describe, it, expect } from "vitest";
import fish from "../data/vendor/fish.json";
import { checkPair, toCompatSpecies } from "./compatibility";
import { pairVerdict, vendorPairVerdict, type PairFish } from "./stockEngine";
import type { FishSpecies } from "./catalog";

const F = (name: string) => (fish as unknown as (FishSpecies & PairFish)[]).find((f) => f.species === name)!;
const screen = (a: string, b: string) => checkPair(toCompatSpecies(F(a)), toCompatSpecies(F(b)));
const stock = (a: string, b: string) => pairVerdict(F(a), F(b));

describe("tank-mate corrections", () => {
  it("the planner's pairVerdict is the Compatibility screen's verdict", () => {
    const names = ["Neon Tetra", "Angelfish", "Clown Loach", "Cherry Shrimp", "Betta (Male)", "Amano Shrimp", "Oscar", "Discus"];
    for (const a of names) for (const b of names) {
      if (a === b) continue;
      const s = screen(a, b);
      expect(stock(a, b), `${a} + ${b}`).toMatchObject({ level: s.level === "unknown" ? "warn" : s.level, reason: s.reason });
    }
  });

  it("botiid loaches eat shrimp and snails; gentle loaches don't", () => {
    for (const loach of ["Clown Loach", "Yoyo Loach"]) {
      expect(screen(loach, "Cherry Shrimp")).toMatchObject({ level: "bad", reason: `${loach} will eat or harass Cherry Shrimp` });
      expect(stock(loach, "Cherry Shrimp")).toMatchObject({ level: "bad", reason: `${loach} will eat or harass Cherry Shrimp` });
    }
    expect(screen("Clown Loach", "Mystery Snail").level).toBe("bad");
    expect(screen("Kuhli Loach", "Cherry Shrimp").level).not.toBe("bad");
  });

  it("warns that any fish may eat shrimplets, but not for Amano shrimp", () => {
    expect(screen("Neon Tetra", "Cherry Shrimp")).toMatchObject({ level: "warn", reason: "Young Cherry Shrimp may be eaten by Neon Tetra" });
    expect(screen("Neon Tetra", "Amano Shrimp").level).toBe("ok");
  });

  it("bettas may hunt dwarf shrimp; adult Amanos usually cope", () => {
    expect(screen("Betta (Male)", "Cherry Shrimp")).toMatchObject({ level: "warn", reason: "Betta (Male) may hunt adult Cherry Shrimp" });
    expect(screen("Amano Shrimp", "Betta (Male)")).toMatchObject({ level: "warn", reason: "Adult Amano Shrimp usually cope with Betta (Male) given cover" });
  });

  it("land crabs need a paludarium", () => {
    expect(screen("Purple Vampire Crab", "Neon Tetra")).toMatchObject({ level: "warn", reason: "Purple Vampire Crab needs a paludarium" });
    expect(stock("Purple Vampire Crab", "Neon Tetra").reason).toMatch(/needs a paludarium/);
  });

  it("assassin snails threaten small snails, worded the right way round", () => {
    const v = screen("Assassin Snail", "Mystery Snail");
    expect(v).toMatchObject({ level: "warn", reason: "Assassin Snail may eat small or young Mystery Snail" });
    expect(v.reasons.join(" ")).not.toMatch(/Assassin Snail is at some risk/);
    expect(stock("Assassin Snail", "Zebra Nerite").level).toBe("warn");
    expect(vendorPairVerdict(F("Assassin Snail"), F("Zebra Nerite")).level).toBe("bad"); // the vendor's own verdict is kept
  });

  it("compares hardness only where it is a keeping-guide range", () => {
    expect(screen("Crystal Red Shrimp", "Zebra Nerite").reasons).toContain("Crystal Red Shrimp and Zebra Nerite need different water hardness");
    expect(screen("Neon Tetra", "Harlequin Rasbora").level).toBe("ok");
  });

  it("predation by size still blocks big fish, and missing data reads as unknown, not 0 °C", () => {
    expect(screen("Oscar", "Cherry Shrimp").level).toBe("bad");
    expect(screen("Common Goldfish", "Neon Tetra").level).toBe("bad");
    const noTemp = { ...toCompatSpecies(F("Neon Tetra")), tempMinC: null, tempMaxC: null };
    expect(checkPair(noTemp, toCompatSpecies(F("Harlequin Rasbora"))).level).toBe("unknown");
  });
});
