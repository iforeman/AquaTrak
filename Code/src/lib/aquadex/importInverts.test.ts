import { describe, it, expect } from "vitest";
import {
  sciKey,
  nameKey,
  buildKeys,
  duplicateReason,
  waterTypesOf,
  resolveMediaUri,
} from "../../../scripts/import-aquadex-inverts.mjs";

describe("sciKey", () => {
  it("drops the taxonomic qualifier 'var.' so a described animal keys like the bare species", () => {
    expect(sciKey("Cambarellus patzcuarensis (var. Orange)")).toBe(
      sciKey("Cambarellus patzcuarensis Orange"),
    );
  });

  it("does not eat the start of a longer word (collar -> lar, not a false var/cf match)", () => {
    expect(sciKey("Colias collar")).toBe("colias collar");
  });
});

describe("nameKey", () => {
  it("strips the invertebrate noun so 'Crystal Red Shrimp' keys like 'Crystal red'", () => {
    expect(nameKey("Crystal Red Shrimp")).toBe(nameKey("Crystal red"));
    expect(nameKey("Crystal Red Shrimp")).toBe("crystal red");
  });

  it("drops every invertebrate noun and empty tokens", () => {
    expect(nameKey("Cherry Shrimp")).toBe("cherry");
    expect(nameKey("Mystery ")).toBe("mystery");
  });
});

describe("buildKeys", () => {
  it("builds a sci set from scientific names and a names set from name/species/localized names", () => {
    const keys = buildKeys([
      { name: "Pom Pom Crab", species: "Pom pom", scientificName: "Ptychognathus barbatus" },
    ]);
    expect(keys.sci.has("ptychognathus barbatus")).toBe(true);
    expect(keys.names.has("pom pom")).toBe(true);
    expect(keys.sci.has("")).toBe(false);
    expect(keys.names.has("")).toBe(false);
  });

  it("tolerates rows missing species / names fields", () => {
    const keys = buildKeys([{ name: "Pom Pom Crab", scientificName: "Ptychognathus barbatus" }]);
    expect(keys.sci.has("ptychognathus barbatus")).toBe(true);
    expect(keys.names.has("pom pom")).toBe(true);
  });
});

describe("duplicateReason", () => {
  it("returns null when the row collides with nothing", () => {
    const keys = buildKeys([{ name: "Pom Pom Crab", scientificName: "Ptychognathus barbatus" }]);
    expect(
      duplicateReason(
        { commonName: "Boxing crab", scientificName: "Lybia tessellata", synonyms: [] },
        keys,
      ),
    ).toBeNull();
  });

  it("reports a synthetic match as a scientific-name duplicate", () => {
    const keys = buildKeys([
      { name: "Boxing Crab", scientificName: "Lybia tessellata" },
    ]);
    expect(
      duplicateReason(
        { commonName: "Lybia", scientificName: "Lybia tessellata", synonyms: [] },
        keys,
      ),
    ).toBe("scientific name");
  });

  it("reports a synonym match as 'synonym <name>' without falling back to common name", () => {
    const keys = buildKeys([
      { name: "Pom Pom Crab", scientificName: "Lybia tessellata" },
    ]);
    expect(
      duplicateReason(
        { commonName: "Boxing crab", scientificName: "Lybia sp.", synonyms: ["Lybia tessellata"] },
        keys,
      ),
    ).toBe("synonym Lybia tessellata");
  });

  it("reports a common-name match", () => {
    const keys = buildKeys([
      { name: "Cherry Shrimp", species: "Neocaridina davidi", scientificName: "Neocaridina davidi" },
    ]);
    expect(
      duplicateReason(
        { commonName: "Cherry", scientificName: "Neocaridina nova", synonyms: [] },
        keys,
      ),
    ).toBe("common name");
  });
});

describe("waterTypesOf", () => {
  it("maps a single flag to its AquaDex word", () => {
    expect(waterTypesOf({ is_freshwater: 0, is_brackish: 0, is_marine: 1 })).toEqual(["Seawater"]);
    expect(waterTypesOf({ is_freshwater: 1, is_brackish: 0, is_marine: 0 })).toEqual(["Freshwater"]);
  });

  it("joins every true flag in fresh/brackish/marine order", () => {
    expect(waterTypesOf({ is_freshwater: 1, is_brackish: 1, is_marine: 1 })).toEqual([
      "Freshwater",
      "Brackish",
      "Seawater",
    ]);
  });

  it("yields an empty list when no flag is set", () => {
    expect(waterTypesOf({})).toEqual([]);
  });
});

describe("resolveMediaUri", () => {
  it("reads a pack:// uri from the app's bundled reference media", () => {
    expect(resolveMediaUri("pack://images/invertebrate/abalone/portrait.webp", "/REPO", "/DB")).toBe(
      "/REPO/crates/aquadex-core/reference/media/images/invertebrate/abalone/portrait.webp",
    );
  });

  it("reads a user:// uri from a drop-in folder next to the DB", () => {
    expect(resolveMediaUri("user://shrimp.jpg", "/REPO", "/DB")).toBe("/DB/aquadex-media/shrimp.jpg");
  });

  it("returns null for a null uri or an unknown scheme", () => {
    expect(resolveMediaUri(null, "/REPO", "/DB")).toBeNull();
  });
});
