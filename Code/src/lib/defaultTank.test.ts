import { describe, it, expect } from "vitest";
import { startupTank } from "./defaultTank";

describe("startupTank", () => {
  it("returns a saved default that still exists among the ids", () => {
    expect(startupTank(["a", "b", "c"], "b")).toBe("b");
  });

  it("ignores a saved default whose tank was deleted (unknown id → null)", () => {
    expect(startupTank(["a", "b"], "c")).toBeNull();
  });

  it("returns null when there is no saved default", () => {
    expect(startupTank(["a", "b"], null)).toBeNull();
  });
});
