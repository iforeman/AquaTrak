import { describe, it, expect } from "vitest";
// @ts-ignore - an untyped Node ESM script; type the two exports via the cast below
import * as mod from "../../scripts/fetch-plant-images.mjs";

const { plantSlug, pickImage, binomial } = mod as {
  plantSlug: (name: string) => string;
  binomial: (scientific: string) => string | null;
  pickImage: (
    pages: unknown,
    genus?: string,
  ) => null | {
    title: string;
    url: string;
    licence: string;
    author: string;
    page: string;
  };
};

const page = (
  o: {
    title?: string;
    mime?: string;
    licence?: string;
    author?: string;
    thumburl?: string;
    descriptionurl?: string;
  } = {},
): any => {
  const {
    title = "File:Plant.jpg",
    mime = "image/jpeg",
    licence = "CC BY 4.0",
    author = '<a href="https://commons.wikimedia.org/wiki/User:Jane">Jane Doe</a>',
    thumburl = "https://upload.wikimedia.org/thumb/...",
    descriptionurl = "https://commons.wikimedia.org/wiki/File:Plant.jpg",
  } = o;
  return {
    title,
    imageinfo: [
      {
        mime,
        thumburl,
        descriptionurl,
        extmetadata: {
          LicenseShortName: { value: licence },
          Artist: { value: author },
        },
      },
    ],
  };
};

describe("plantSlug", () => {
  it("lowercases and turns non-alphanumeric runs into single dashes", () => {
    expect(plantSlug("Java Fern")).toBe("java-fern");
    expect(plantSlug("Java Fern Windelov")).toBe("java-fern-windelov");
    expect(plantSlug("A&b c")).toBe("a-b-c");
    expect(plantSlug("Flame Moss 'sp.'")).toBe("flame-moss-sp");
  });

  it("collapses consecutive separators and trims leading/trailing dashes", () => {
    expect(plantSlug("!! Java Moss ??")).toBe("java-moss");
    expect(plantSlug("  Aphelostoma  sp. 'X' ")).toBe("aphelostoma-sp-x");
    expect(plantSlug("Aphelostoma sp.")).toBe("aphelostoma-sp");
  });

  it("keeps digits and blank/punctuation-only input is empty", () => {
    expect(plantSlug("Aphelostoma L155")).toBe("aphelostoma-l155");
    expect(plantSlug("")).toBe("");
    expect(plantSlug("!!!")).toBe("");
  });
});

describe("pickImage", () => {
  it("skips herbarium / map / distribution / illustration / diagram titles", () => {
    const pages = [
      { ...page(), title: "File:Mycena Herbarium sheet.jpg" },
      { ...page(), title: "File:Map of distribution 2.jpg" },
      { ...page(), title: "File:Botanical illustration of a leaf.png" },
      { ...page(), title: "File:Growth diagram.jpg" },
      { ...page(), title: "Photo.jpg" },
    ];
    const pick = pickImage(pages);
    expect(pick).not.toBeNull();
    expect(pick!.title).toBe("Photo.jpg");
  });

  it("skips images whose short licence is not a free one", () => {
    const pages = [
      page({ title: "File:Restricted.jpg", licence: "All Rights Reserved" }),
      page({
        title: "File:GFDL.jpg",
        licence: "GNU Free Documentation License 1.3",
      }),
      page({ title: "File:OK.jpg", licence: "CC BY 4.0" }),
    ];
    const pick = pickImage(pages);
    expect(pick).not.toBeNull();
    expect(pick!.title).toBe("File:OK.jpg");
    expect(pick!.licence).toBe("CC BY 4.0");
  });

  it("accepts the free licence variants", () => {
    for (const licence of ["CC0", "Public Domain", "CC-BY-SA 3.0", "CC BY-SA 4.0", "PD"]) {
      const pick = pickImage([{ ...page({ licence }) }]);
      expect(pick, licence).not.toBeNull();
      expect(pick!.licence).toBe(licence);
    }
  });

  it("skips non-JPEG image types even when the licence is free", () => {
    const pages = [
      page({ title: "File:Transparent.png", mime: "image/png", licence: "CC0" }),
      page({ title: "File:Animated gif.jpg", mime: "image/gif", licence: "CC0" }),
      page({ title: "File:Good.jpg", mime: "image/jpeg", licence: "CC0" }),
    ];
    const pick = pickImage(pages);
    expect(pick).not.toBeNull();
    expect(pick!.title).toBe("File:Good.jpg");
  });

  it("returns the required fields for a clean page", () => {
    const pick = pickImage([
      page({
        title: "File:Java fern 1.jpg",
        thumburl: "https://upload.wikimedia.org/thumb/x/500px-Java_fern_1.jpg",
        descriptionurl: "https://commons.wikimedia.org/wiki/File:Java_fern_1.jpg",
        author: '<a href="u">Jane Doe</a>',
      }),
    ]);
    expect(pick).not.toBeNull();
    expect(pick!.title).toBe("File:Java fern 1.jpg");
    expect(pick!.url).toContain("500px-Java_fern_1.jpg");
    expect(pick!.licence).toBe("CC BY 4.0");
    expect(pick!.author).toBe("Jane Doe");
    expect(pick!.page).toBe("https://commons.wikimedia.org/wiki/File:Java_fern_1.jpg");
  });

  it("strips HTML tags from the artist credit", () => {
    const pick = pickImage([
      page({
        author:
          '<a href="https://commons.wikimedia.org/wiki/User:Jane">Jane Doe</a> & <span>Smith</span>',
      }),
    ]);
    expect(pick!.author).toBe("Jane Doe & Smith");
  });

  it("returns null when every page is filtered", () => {
    const pages = [
      page({ title: "File:Bad Herbarium.jpg" }),
      page({ title: "File:PNG.png", mime: "image/png", licence: "CC0" }),
      page({ title: "File:Restrict.jpg", licence: "All Rights Reserved" }),
    ];
    expect(pickImage(pages)).toBeNull();
  });

  it("returns null for no pages / junk input", () => {
    expect(pickImage(null)).toBeNull();
  });

  it("skips a title without the plant's genus", () => {
    const pages = [page({ title: "File:Symphysodon Red Turquoise.jpg" })];
    expect(pickImage(pages, "Echinodorus")).toBeNull();
    expect(pickImage(pages)).not.toBeNull();
  });

  it("widens to the species only when the name has one", () => {
    expect(binomial("Anubias barteri 'Coffeefolia'")).toBe("Anubias barteri");
    expect(binomial("Anubias barteri var. nana 'Petite'")).toBe("Anubias barteri");
    expect(binomial("Echinodorus 'Ozelot'")).toBeNull();
    expect(binomial("Rotala sp. 'H'Ra'")).toBeNull();
    expect(pickImage(undefined)).toBeNull();
    expect(pickImage([])).toBeNull();
    expect(pickImage([{ title: "File:X.jpg" }])).toBeNull(); // no imageinfo
  });

  it("accepts a MediaWiki keyed-pages object, not just an array", () => {
    const byId = {
      "11": { ...page(), title: "File:One.jpg" },
      "12": { ...page(), title: "File:Two.jpg" },
    };
    const pick = pickImage(byId);
    expect(pick).not.toBeNull();
    expect(pick!.title).toBe("File:One.jpg");
  });
});
