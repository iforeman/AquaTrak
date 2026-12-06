import { describe, it, expect } from "vitest";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as testdb.ts)
import { existsSync } from "node:fs";

describe("leftovers (T152)", () => {

  it("the old style sample pages are removed", () => {
    expect(existsSync(new URL("../../../design/ui-style-samples.html", import.meta.url))).toBe(false);
    expect(existsSync(new URL("../../../design/ui-style-samples-2.html", import.meta.url))).toBe(false);
  });
});
