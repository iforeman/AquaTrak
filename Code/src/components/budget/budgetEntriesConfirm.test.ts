import { describe, it, expect } from "vitest";
import src from "./BudgetEntries.tsx?raw";

describe("Budget entry delete asks first", () => {
  it("the × button confirms through askConfirm before removing", () => {
    expect(src).toMatch(/if \(!\(await askConfirm\(`Delete "\$\{label\}"\? This cannot be undone\.`\)\)\) return;/);
    expect(src).toContain("handleRemove(rid, r.label)");
  });
});
