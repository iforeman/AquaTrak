import { describe, it, expect } from "vitest";
import { kingdomParam } from "./indexFilter";
import AppRaw from "../../App.tsx?raw";

describe("kingdomParam", () => {
  it("reads a valid kingdom from the search string", () => {
    expect(kingdomParam("?kingdom=plant")).toBe("plant");
    expect(kingdomParam("?q=x&kingdom=fish")).toBe("fish");
  });

  it("returns null for an empty or unknown kingdom", () => {
    expect(kingdomParam("")).toBeNull();
    expect(kingdomParam("?kingdom=trees")).toBeNull();
  });
});

describe("App Aquadex redirects", () => {
  it("declares the /fish, /plants and /invertebrates redirects to /aquadex", () => {
    expect(AppRaw).toContain('path="/plants"');
    expect(AppRaw).toContain('path="/fish"');
    expect(AppRaw).toContain('path="/invertebrates"');
    expect(AppRaw).toContain("kingdom=invertebrate");
  });
});
