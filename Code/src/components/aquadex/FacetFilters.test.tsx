import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FilterMenu } from "../ui/page";

vi.mock("lucide-react", () => ({
  SlidersHorizontal: () => null,
  ChevronDown: () => null,
  RotateCcw: () => null,
  Search: () => null,
  Info: () => null,
}));
vi.mock("./SpecimenIndex", () => ({
  useIndexView: () => ({ rows: [], list: [], base: [], isLoading: false }),
}));
vi.mock("../../hooks/useUnits", () => ({
  useUnits: () => ({
    volume: "L",
    length: "cm",
    temp: "C",
    hardness: "dH",
    volumeOptions: [],
    lengthOptions: [],
    tempOptions: [],
    hardnessOptions: [],
    setVolume() {},
    setLength() {},
    setTemp() {},
    setHardness() {},
  }),
}));
vi.mock("../../lib/aquadex/store", async (orig) => {
  const actual = await orig<any>();
  const store = actual.useAquadexStore;
  return {
    useAquadexStore: <T,>(sel?: (s: any) => T): T => (sel ? sel(store.getState()) : store()),
  };
});

const panel = async () => (await import("./FacetFilters")).FacetFilters;

const nodes = (n: any): any[] => {
  if (Array.isArray(n)) return n.flatMap(nodes);
  if (!n?.props) return [];
  if (n.type === FilterMenu) return [n];
  if (typeof n.type === "function") return nodes(n.type(n.props));
  return [n, ...nodes(n.props.children), ...nodes(n.props.actions)];
};

const tick = (tree: any[], value: string) => {
  const menu = tree.find(
    (n: any) => n.type === FilterMenu && n.props.groups.some((g: any) => g.options.some((o: any) => o.value === value)),
  );
  expect(menu).toBeTruthy();
  menu.props.onChange(new Set([...menu.props.selected, value]));
};

describe("FacetFilters (11-modifications-01)", () => {
  let real: typeof import("../../lib/aquadex/store").useAquadexStore;

  beforeEach(async () => {
    const mod = await vi.importActual<typeof import("../../lib/aquadex/store")>(
      "../../lib/aquadex/store",
    );
    real = mod.useAquadexStore;
    real.setState(real.getInitialState());
  });

  const renderPanel = async () => {
    const FacetFilters = await panel();
    return renderToStaticMarkup(<FacetFilters fits={null} />);
  };

  it("draws the filter bar, its menus and the open panel", async () => {
    const html = await renderPanel();
    expect(html).toContain('aria-label="Filters"'); // the panel section
    expect(html).toContain('id="aquadex-facets"');
    for (const label of ["Water type", "Ease of care", "More filters"]) expect(html).toContain(`${label}: All`);
    const ranges = html.match(/class="neu-range w-full"/g) ?? [];
    expect(ranges.length).toBeGreaterThanOrEqual(4); // low + high for pH and temperature
    expect(html).toMatch(/aria-controls="aquadex-facets"/);
  });

  it("shows a neu-chip with the active facet count", async () => {
    real.getState().toggleFacet("categories", "fish");
    const html = await renderPanel();
    expect(html).toMatch(/neu-chip[^>]*>1<\/span>/);
  });

  it("ticking Plants sets categories to [plant] and Reset clears it", async () => {
    const FacetFilters = await panel();
    let tree = nodes(FacetFilters({ fits: null }));
    tick(tree, "categories:plant");
    expect(real.getState().facets.categories).toEqual(["plant"]);

    tree = nodes(FacetFilters({ fits: null }));
    const reset = tree.find((n: any) => n?.props?.["aria-label"] === "Reset filters");
    expect(reset).toBeTruthy();
    reset.props.onClick();
    expect(real.getState().facets.categories).toEqual([]);
  });

  it("the toggle hides #aquadex-facets when its open state is closed", async () => {
    const FacetFilters = await panel();
    const open = renderToStaticMarkup(FacetFilters({ fits: null }));
    expect(open).toContain('id="aquadex-facets"');

    const tree = nodes(FacetFilters({ fits: null }));
    const toggle = tree.find((n: any) => n?.props?.["aria-controls"] === "aquadex-facets");
    expect(toggle).toBeTruthy();
    toggle.props.onClick();
    expect(real.getState().showFilters).toBe(false);

    const closed = nodes(FacetFilters({ fits: null }));
    expect(closed.every((n: any) => n?.props?.id !== "aquadex-facets")).toBe(true);
  });
});
