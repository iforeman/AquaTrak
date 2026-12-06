import { beforeAll, beforeEach, describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Aquadex from "./Aquadex";
import fishJson from "../data/vendor/fish.json";
import type { IndexEntry } from "../lib/aquadex/catalog";

const ui = vi.hoisted(() => ({
  selectedTankId: null as string | null,
  activeTankId: null as string | null,
  setSelectedTankId: () => {},
  setActiveTankId: () => {},
}));
vi.mock("../state/ui", () => ({
  useUIStore: (pick: (s: typeof ui) => unknown) => pick(ui),
}));

const view = vi.hoisted(() => ({
  rows: [] as IndexEntry[],
  sources: {} as Record<string, unknown>,
}));
vi.mock("@tanstack/react-query", async (orig) => {
  const actual = await orig<any>();
  return {
    ...actual,
    useQuery: (opts: any) => {
      const key = opts?.queryKey;
      if (key?.[0] === "aquadex-index") return { data: view.rows, isLoading: false };
      if (key?.[0] === "aquadex-spotlight")
        return { data: view.sources[key[1]] ?? {}, isLoading: false };
      return { data: undefined, isLoading: false };
    },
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

const FIRST_FISH = (fishJson as unknown as Array<{ slug: string }>)[0]!.slug;

const find = (html: string, what: string, re: RegExp): string => {
  const m = re.exec(html);
  if (!m) throw new Error(`findBy* missed the ${what} — ${re}`);
  return m[0];
};
const findAside = (html: string, label: string): string =>
  find(html, `landmark aside "${label}"`, new RegExp(`<aside[^>]*aria-label="${label}"`));
const findHeading = (html: string, text: string): string =>
  find(html, `heading "${text}"`, new RegExp(`<h[1-6][^>]*>${text}</h[1-6]>`));
const findTab = (html: string, label: string): string =>
  find(html, `Kingdom tab "${label}"`, new RegExp(`<button[^>]*role="tab"[^>]*>${label}<`));

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const render = (path: string) =>
  renderToStaticMarkup(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/aquadex" element={<Aquadex />} />
          <Route path="/aquadex/:slug" element={<Aquadex />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Aquadex layout (11-modifications-01)", () => {
  let real: typeof import("../lib/aquadex/store").useAquadexStore;

  beforeEach(async () => {
    const mod = await vi.importActual<typeof import("../lib/aquadex/store")>(
      "../lib/aquadex/store",
    );
    real = mod.useAquadexStore;
    real.setState(real.getInitialState());
  });

  beforeAll(async () => {
    const { aquadexIndex } = await import("../lib/aquadex/catalog");
    const { fishCatalog } = await import("../lib/catalog");
    const rows = await aquadexIndex();
    const entry = rows.find((r) => r.slug === FIRST_FISH);
    expect(entry, `first fish.json slug ${FIRST_FISH} is in the index`).toBeTruthy();
    view.rows = entry ? [entry] : rows;
    const fish = await fishCatalog();
    view.sources[FIRST_FISH] = { fish: fish.find((f) => f.slug === FIRST_FISH) ?? fish[0] };
  });

  it("at /aquadex: the Specimen Index and Codex Page landmarks, their headings, the Kingdom tabs and the Filters button", () => {
    const html = render("/aquadex");

    expect(findAside(html, "Specimen index")).toContain('aria-label="Specimen index"');
    expect(findAside(html, "Codex page")).toContain('aria-label="Codex page"');

    expect(findHeading(html, "Specimen Index")).toContain("Specimen Index");
    expect(findHeading(html, "Codex Page")).toContain("Codex Page");

    expect(html).toContain('aria-label="Kingdom"');
    findTab(html, "All specimens");
    findTab(html, "Fish");
    findTab(html, "Plants");
    findTab(html, "Invertebrates");

    const filters = find(
      html,
      "Filters button",
      /<button[^>]*aria-controls="aquadex-facets"[\s\S]*?Filters[\s\S]*?<\/button>/,
    );
    expect(filters).toContain("aquadex-facets");
    expect(filters).toContain("Filters");
  });

  it("at /aquadex/<first fish slug>: the '▸ Turn the page' button, 'In your tank' and 'On this page'", () => {
    const html = render(`/aquadex/${FIRST_FISH}`);

    expect(
      find(html, "turn-the-page button", /<button[^>]*>[\\s\\S]*?▸ Turn the page</),
    ).toContain("▸ Turn the page");

    expect(findHeading(html, "In your tank")).toContain("In your tank");
    expect(findHeading(html, "On this page")).toContain("On this page");
  });
});
