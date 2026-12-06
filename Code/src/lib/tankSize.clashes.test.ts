import { describe, it, expect } from "vitest";
import { stockClashes } from "./tankSize";
import { fishCatalog } from "./catalog";

describe("stockClashes", () => {
  it("flags a predator with neon tetras, with a reason", async () => {
    const c = await fishCatalog();
    const clashes = stockClashes(["Neon Tetra", "African Knifefish"], c);
    expect(clashes).toHaveLength(1);
    expect(clashes[0]!.level).not.toBe("ok");
    expect(clashes[0]!.reason.length).toBeGreaterThan(0);
  });

  it("is empty for a peaceful community, and matches display names that differ from the key", async () => {
    const c = await fishCatalog();
    expect(stockClashes(["Neon Tetra", "Panda Cory"], c)).toEqual([]);
    expect(stockClashes(["X-ray Tetra", "African Knifefish"], c).length).toBe(1);
  });

  it("ignores names not in the catalogue", async () => {
    expect(stockClashes(["Not A Fish", "Neon Tetra"], await fishCatalog())).toEqual([]);
  });
});
