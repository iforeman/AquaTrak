import { describe, it, expect } from "vitest";
import supplies from "./Supplies.tsx?raw";
import app from "../App.tsx?raw";

describe("Supplies.tsx is the Pantry", () => {
  it("lists and adds through the shared pantry, not a per-tank list", () => {
    expect(supplies).toContain("listPantry");
    expect(supplies).not.toContain("listByTank");
  });
});

describe("App.tsx routes the screen as /pantry", () => {
  it("maps /tank/:id/pantry and drops the old /supplies route", () => {
    const routes = new Map([...app.matchAll(/<Route\s+path="([^"]+)"\s+element=\{<(\w+)/g)].map((m) => [m[1], m[2]]));
    expect(routes.get("/tank/:id/pantry")).toBe("Supplies");
    expect(routes.has("/tank/:id/supplies")).toBe(false);
  });
});
