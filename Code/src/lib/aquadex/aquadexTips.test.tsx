import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { KINGDOM_TIPS, ADD_TO_AQUADEX_TIP, EXPORT_TIP, IMPORT_TIP, MAPPING_TIP } from "./aquadexTips";
import * as tips from "./aquadexTips";
import { AquadexTransfer } from "../../components/aquadex/AquadexTransfer";
import aquadex from "../../screens/Aquadex.tsx?raw";

const ALL = { ...KINGDOM_TIPS, ADD_TO_AQUADEX_TIP, EXPORT_TIP, IMPORT_TIP, MAPPING_TIP };

describe("the tip texts", () => {
  it("one per Kingdom tab, and the old My species / Skip tips are gone", () => {
    expect(Object.keys(KINGDOM_TIPS).sort()).toEqual(["all", "fish", "invertebrate", "plant"]);
    expect(Object.keys(tips)).not.toContain("MY_SPECIES_TIP");
    expect(Object.keys(tips)).not.toContain("SKIP_REPLACE_TIP");
  });

  it("are detailed: at least two paragraphs and 200 characters each", () => {
    for (const [k, t] of Object.entries(ALL)) {
      expect(t.length, k).toBeGreaterThanOrEqual(200);
      expect(t.split("\n\n").length, k).toBeGreaterThanOrEqual(2);
    }
  });

  it("never set the species that came with the app apart from the ones the user added", () => {
    for (const [k, t] of Object.entries(ALL)) {
      expect(t, k).not.toMatch(/My species(?! \.json)/);
      expect(t, k).not.toMatch(/catalogue/i);
    }
  });

  it("Export names the file, what is inside, the units and the size", () => {
    expect(EXPORT_TIP).toContain("aquatrak-aquadex-<date>.zip");
    for (const s of ["aquadex.json", "species.csv", "images/<species>/", "README.txt", "UTF-8", "°dH", "110 MB", "species you tick"]) {
      expect(EXPORT_TIP).toContain(s);
    }
  });

  it("Import names the files it reads, the matching, the name rule and the picture rules", () => {
    for (const s of [".zip", "aquadex.json", ".csv", "first row = column names", "common name", "updates that species", "JPEG, PNG or WebP", "neon-tetra.jpg", "°F", "°dH"]) {
      expect(IMPORT_TIP).toContain(s);
    }
    expect(MAPPING_TIP).toMatch(/\(not imported\)/);
    expect(MAPPING_TIP).toMatch(/Common name is required/);
  });
});

describe("where they show", () => {
  it("the Aquadex header puts an InfoTip beside every tab and Add to Aquadex", () => {
    expect(aquadex).toContain('<InfoTip label={`About ${t.label}:`} text={KINGDOM_TIPS[t.value]} />');
    expect(aquadex).toContain('<InfoTip label="About Add to Aquadex:" text={ADD_TO_AQUADEX_TIP} />');
    expect(aquadex).toContain("<AquadexTransfer />");
  });

  it("Export and Import each have their tip, readable by screen readers, right after the button", () => {
    const h = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <AquadexTransfer />
      </QueryClientProvider>,
    );
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&#x27;");
    expect(h).toContain(`aria-label="About Export: ${esc(EXPORT_TIP)}"`);
    expect(h).toContain(`aria-label="About Import: ${esc(IMPORT_TIP)}"`);
    expect(h.indexOf(">Export</button>")).toBeLessThan(h.indexOf("About Export"));
    expect(h.indexOf(">Import</button>")).toBeLessThan(h.indexOf("About Import"));
    expect(h).not.toContain("Skip existing");
  });
});
