import { describe, it, expect } from "vitest";
import { detailsOf } from "./EditTank";
import type { Tank } from "../lib/types";

describe("detailsOf", () => {
  it("keeps the detail columns and drops the fields the form edits itself", () => {
    const tank = { id: "t1", name: "Old name", plants: "none", is_quarantine: 0, is_breeding: 0, shape: "Cube", price: 120 } as unknown as Tank;
    const details = detailsOf(tank);
    expect(details.shape).toBe("Cube");
    expect(details.price).toBe(120);
    for (const key of ["id", "name", "plants", "is_quarantine", "is_breeding"]) {
      expect(details).not.toHaveProperty(key);
    }
  });
});
