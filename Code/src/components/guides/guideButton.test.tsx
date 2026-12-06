import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GUIDES, GuideButton, guideSrc, type GuideKey } from "./GuideButton";

const keys = Object.keys(GUIDES) as GuideKey[];
const images = Object.keys(import.meta.glob("/public/guides/*"));
const src = import.meta.glob("/src/{screens,components}/**/*.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

const PLACES: [GuideKey, string][] = [
  ["filter", "/src/screens/Equipment.tsx"],
  ["oxygen", "/src/screens/Equipment.tsx"],
  ["tap-water", "/src/screens/TapWater.tsx"],
  ["stocking", "/src/screens/Stock.tsx"],
  ["feeding", "/src/screens/Stock.tsx"],
  ["disease", "/src/screens/Sos.tsx"],
  ["disease", "/src/screens/FixMyTank.tsx"],
  ["healthy-tank", "/src/screens/CycleCoach.tsx"],
  ["fish-types", "/src/screens/Aquadex.tsx"],
  ["setup", "/src/screens/HelpMeChoose.tsx"],
  ["setup", "/src/components/AddTankDialog.tsx"],
  ["breeding", "/src/components/breeding/BreedingDashboard.tsx"],
];

describe("GuideButton", () => {
  it("has a WebP in public/guides for every guide, and nothing else there", () => {
    expect(images.sort()).toEqual(keys.map((k) => `/public${guideSrc(k)}`).sort());
  });

  it("renders a button labelled with the guide's name", () => {
    expect(renderToStaticMarkup(<GuideButton guide="oxygen" />)).toContain(">Oxygen guide</button>");
  });

  it("gives every guide alt text", () => {
    for (const k of keys) expect(GUIDES[k].alt.length).toBeGreaterThan(40);
  });

  it.each(PLACES)("opens %s from %s", (key, file) => {
    expect(src[file]).toContain(`<GuideButton guide="${key}" />`);
  });

  it("uses every guide somewhere", () => {
    expect(new Set(PLACES.map(([k]) => k))).toEqual(new Set(keys));
  });
});
