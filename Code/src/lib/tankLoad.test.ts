import { describe, it, expect } from "vitest";
import { tankLoad } from "./tankLoad";
import { baseBioload, currentBioload } from "./bioload";

describe("tankLoad (pure)", () => {
  it("100 L, no plants, x1 filtration, 10 neon tetras -> base 20 and ratio = current/20", () => {
    const items = [{ bioPoints: 1, qty: 10, juvenile: false }];
    const result = tankLoad({ litres: 100, plants: "none", filtrationMultiplier: 1, items });

    expect(result.base).toBe(baseBioload(100, "none")); // 100 / 5 = 20
    expect(result.base).toBe(20);
    expect(result.max).toBe(20);

    const expectedCurrent = currentBioload(items);
    expect(result.current).toBe(expectedCurrent);
    expect(result.ratio).toBe(expectedCurrent / 20);
  });

  it("counts species with unknown bioPoints instead of adding load for them", () => {
    const result = tankLoad({
      litres: 100,
      plants: "none",
      filtrationMultiplier: 1,
      items: [
        { bioPoints: 3, qty: 2, juvenile: false },
        { bioPoints: null, qty: 5, juvenile: false },
      ],
    });
    expect(result.current).toBe(6);
    expect(result.unknownCount).toBe(1);
  });

  it("baseBioload falls back to the 'none' divisor for an unknown plant level", () => {
    expect(baseBioload(100, "weird" as never)).toBe(20);
  });

  it("litres 0 -> ratio 0 and status 'lightly' (no divide-by-zero)", () => {
    const result = tankLoad({
      litres: 0,
      plants: "none",
      filtrationMultiplier: 1,
      items: [{ bioPoints: 5, qty: 3, juvenile: false }],
    });

    expect(result.base).toBe(0);
    expect(result.max).toBe(0);
    expect(result.ratio).toBe(0);
    expect(result.status).toBe("lightly");
  });

  it("unknown plant level falls back to 'none'", () => {
    const result = tankLoad({
      litres: 100,
      plants: "totally-unknown",
      filtrationMultiplier: 1,
      items: [],
    });

    expect(result.base).toBe(baseBioload(100, "none")); // 100 / 5 = 20
    expect(result.base).toBe(20);
  });
});
