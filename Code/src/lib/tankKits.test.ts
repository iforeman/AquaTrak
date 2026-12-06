import { describe, it, expect } from "vitest";
import { volumeLitres } from "./tankKits";

describe("tankKits", () => {
  it("volumeLitres(60, 30, 36) = 64.8", () => {
    expect(volumeLitres(60, 30, 36)).toBe(64.8);
  });

  it("volumeLitres rounds to one decimal", () => {
    expect(volumeLitres(100, 50, 40)).toBe(200);
  });
});
