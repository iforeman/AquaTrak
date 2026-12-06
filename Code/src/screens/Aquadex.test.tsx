import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import type { IndexEntry, Category } from "../lib/aquadex/catalog";

const view = vi.hoisted(() => ({
  rows: [] as IndexEntry[],
  isLoading: false,
}));

vi.mock("@tanstack/react-query", async (orig) => {
  const actual = await orig<any>();
  return {
    ...actual,
    useQuery: (opts: any) =>
      opts?.queryKey?.[0] === "aquadex-index"
        ? { data: view.rows, isLoading: view.isLoading }
        : opts?.queryKey?.[0] === "aquadex-spotlight"
          ? { data: {}, isLoading: false } // an empty source, so the Codex Page gets a specimen
          : { data: undefined, isLoading: false },
  };
});
vi.mock("lucide-react", () => ({
  Search: () => null,
  X: () => null,
  XIcon: () => null, // the My species dialog
  Info: () => null, // 23-issues-04 (T172): the InfoTips beside the header controls
  SlidersHorizontal: () => null,
  ChevronDown: () => null,
  RotateCcw: () => null,
  Plus: () => null,
}));
vi.mock("../lib/aquadex/store", async (orig) => {
  const actual = await orig<any>();
  const store = actual.useAquadexStore;
  return {
    useAquadexStore: <T,>(sel?: (s: any) => T): T => (sel ? sel(store.getState()) : store()),
  };
});

const slugOrName = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const mk = (
  category: Category,
  commonName: string,
  scientificName: string,
  origin: IndexEntry["origin"] = "catalogue",
): IndexEntry => ({
  slug: slugOrName(commonName),
  category,
  origin,
  commonName,
  scientificName,
  otherNames: [],
  family: null,
  waterTypes: ["freshwater"],
  ease: "Beginner",
  temperament: "Peaceful",
  phMin: null,
  phMax: null,
  tempMinC: null,
  tempMaxC: null,
});

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const render = async (path: string) => {
  const Aquadex = (await import("./Aquadex")).default;
  return renderToStaticMarkup(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/aquadex" element={<Aquadex />} />
          <Route path="/aquadex/:slug" element={<Aquadex />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("Aquadex layout (11-modifications-01)", () => {
  let real: typeof import("../lib/aquadex/store").useAquadexStore;

  beforeEach(async () => {
    const mod = await vi.importActual<typeof import("../lib/aquadex/store")>(
      "../lib/aquadex/store",
    );
    real = mod.useAquadexStore;
    real.setState(real.getInitialState());
    view.rows = [];
    view.isLoading = false;
  });

  it("draws the header, the three panes and selects the 'all' Kingdom tab", async () => {
    const html = await render("/aquadex");
    expect(html).toMatch(/<h1[^>]*>Aquadex<\/h1>/);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Kingdom"');
    expect(html).toContain("All specimens");
    expect(html).toContain(">Fish<");
    expect(html).toContain(">Plants<");
    expect(html).toContain(">Invertebrates<");
    expect(html).toContain('aria-label="Specimen index"');
    expect(html).toContain('aria-label="Aquadex main"');
    expect(html).toContain('aria-label="Codex page"');
    expect(html).toContain('id="aquadex-main"');
    expect(html).toContain("Specimen index");
    expect(html).not.toContain("Add to tank");
    expect(html).toMatch(/aria-selected="true"[^>]*>All specimens/);
  });

  it("marks a catalogue entry's 'Add to tank' record and switches the breadcrumb to the spotlight", async () => {
    view.rows = [mk("fish", "Red Neon", "Paracheirodon innesi", "catalogue")];
    const html = await render("/aquadex/red-neon");
    expect(html).toContain("Specimen spotlight");
    expect(html).toContain("Add to tank");
  });

  it("ships the 'Add to tank' record for a plant and for a species the user added", async () => {
    view.rows = [mk("plant", "Amazon Sword", "Echinodorus gracilis", "plants")];
    expect(await render(`/aquadex/${slugOrName("Amazon Sword")}`)).toContain("Add to tank");
    view.rows = [mk("fish", "My Fish", "Mea piscis", "mine")];
    expect(await render("/aquadex/my-fish")).toContain("Add to tank");
  });

  it("has Add to Aquadex, Export and Import, and no My species filter or Skip existing", async () => {
    const html = await render("/aquadex");
    expect(html).toContain(">Add to Aquadex</button>");
    expect(html).toContain(">Export</button>");
    expect(html).toContain(">Import</button>");
    expect(html).not.toContain(">My species</button>"); // the tip may still mention an older My species file
    expect(html).not.toContain("Add to My species");
    expect(html).not.toContain("Skip existing");
  });

  it("reflects the selected Kingdom tab from the store's filter", async () => {
    real.getState().setFilter("fish");
    const html = await render("/aquadex");
    expect(html).toMatch(/aria-selected="true"[^>]*>Fish</);
    expect(html).not.toMatch(/aria-selected="true"[^>]*>All specimens/);
  });
});
