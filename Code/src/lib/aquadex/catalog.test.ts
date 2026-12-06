import { describe, it, expect } from "vitest";
import { aquadexIndex, aquadexInverts } from "./catalog";

describe("Aquadex catalogue index", () => {
  it("gives every entry a unique slug", async () => {
    const idx = await aquadexIndex();
    const slugs = idx.map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("indexes all 173 planted-tank species", async () => {
    const idx = await aquadexIndex();
    expect(idx.filter((e) => e.origin === "plants")).toHaveLength(173);
  });

  it("indexes the 816 catalogue rows", async () => {
    const idx = await aquadexIndex();
    expect(idx.filter((e) => e.origin === "catalogue")).toHaveLength(816);
  });

  it("indexes one entry per AquaDex invertebrate", async () => {
    const idx = await aquadexIndex();
    expect(idx.filter((e) => e.origin === "aquadex")).toHaveLength(aquadexInverts().length);
  });
});
