import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { IndexEntry, Category } from "../../lib/aquadex/catalog";

const view = vi.hoisted(() => ({
  rows: [] as IndexEntry[],
  readings: [] as { id: number; ph: number | null; temperature: number | null }[],
  isLoading: false,
}));

vi.mock("@tanstack/react-query", async (orig) => {
  const actual = await orig<any>();
  return {
    ...actual,
    useQuery: (opts: any) => {
      const key = opts?.queryKey?.[0];
      if (key === "aquadex-index") return { data: view.rows, isLoading: view.isLoading };
      if (key === "aquadex-fits") return { data: view.readings, isLoading: false };
      return { data: undefined, isLoading: false };
    },
  };
});
vi.mock("lucide-react", () => ({ Search: () => null, X: () => null }));
vi.mock("../../lib/aquadex/store", async (orig) => {
  const actual = await orig<any>();
  const store = actual.useAquadexStore;
  return {
    useAquadexStore: <T,>(sel?: (s: any) => T): T => (sel ? sel(store.getState()) : store()),
  };
});

const mk = (category: Category, commonName: string, scientificName: string): IndexEntry => ({
  slug: `${category}-${commonName}`,
  category,
  origin: "aquadex",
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
const renderList = async (path = "/aquadex") => {
  const SpecimenList = (await import("./SpecimenList")).SpecimenList;
  return renderToStaticMarkup(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[path]}>
        <SpecimenList />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("SpecimenList (11-modifications-01)", () => {
  let real: typeof import("../../lib/aquadex/store").useAquadexStore;

  beforeEach(async () => {
    const mod = await vi.importActual<typeof import("../../lib/aquadex/store")>(
      "../../lib/aquadex/store",
    );
    real = mod.useAquadexStore;
    real.setState(real.getInitialState());
    view.rows = [];
    view.readings = [];
    view.isLoading = false;
  });

  it("renders a heading per Kingdom when the tab is 'all'", async () => {
    view.rows = [
      mk("fish", "Red Neon", "Paracheirodon innesi"),
      mk("fish", "Angelfish", "Pterophyllum scalare"),
      mk("plant", "Amazon Sword", "Echinodorus gracilis"),
      mk("plant", "Java Moss", "Vesicularia dubyana"),
      mk("invertebrate", "Cherimoya", "Paguristes sp."),
    ];
    const html = await renderList();

    const fish = html.indexOf("Fish · 2");
    const plant = html.indexOf("Plants · 2");
    const invert = html.indexOf("Invertebrates · 1");
    expect(html).toContain("All specimens");
    expect(fish).toBeGreaterThan(-1);
    expect(plant).toBeGreaterThan(-1);
    expect(invert).toBeGreaterThan(-1);
    expect(fish).toBeLessThan(plant);
    expect(plant).toBeLessThan(invert);
    expect(html).not.toContain("5 entries");
    expect((await import("./SpecimenIndex")).entryCount(view.rows.length)).toBe("5 entries");
  });

  it("collapses to a single group for a Kingdom tab", async () => {
    real.getState().setFilter("fish");
    view.rows = [
      mk("fish", "Red Neon", "Paracheirodon innesi"),
      mk("plant", "Amazon Sword", "Echinodorus gracilis"),
      mk("invertebrate", "Cherimoya", "Paguristes sp."),
    ];
    const html = await renderList();
    expect(html).toContain("Fish · 1");
    expect(html).not.toContain("Plants ·");
    expect(html).not.toContain("Invertebrates ·");
    expect((await import("./SpecimenIndex")).entryCount(1)).toBe("1 entry");
  });

  it("shows the empty notice when a name query matches nothing", async () => {
    real.getState().setNameQuery("zzzzno-such-specimen");
    view.rows = [
      mk("fish", "Red Neon", "Paracheirodon innesi"),
      mk("plant", "Java Moss", "Vesicularia dubyana"),
    ];
    const html = await renderList();
    expect(html).toContain(
      "No specimens match — loosen a search or a filter in the Specimen Index.",
    );
    expect(html).not.toContain("Fish ·");
    expect(html).not.toContain("Red Neon");
  });

  it("opens a page window and offers 'Show more (N left)'", async () => {
    view.rows = Array.from({ length: 301 }, (_, i) =>
      mk("fish", `Fish ${i}`, `Sci ${i}`),
    );
    const html = await renderList();
    expect(html).toContain("Fish · 301");
    expect(html).toContain("Show more (1 left)");
  });

  it("draws twelve neu-pressed placeholder rows while loading", async () => {
    view.isLoading = true;
    view.rows = [mk("fish", "Red Neon", "Paracheirodon innesi")];
    const html = await renderList();
    expect(html).toContain("All specimens");
    const placeholders = html.match(/neu-pressed/g) ?? [];
    expect(placeholders.length).toBe(12);
  });
});
