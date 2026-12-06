import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type React from "react";

const route = vi.hoisted(() => ({ slug: "" as string | undefined }));

vi.mock("@tanstack/react-query", async (orig) => {
  const actual = await orig<any>();
  return { ...actual, useQuery: () => ({ data: [], isLoading: false }) };
});
vi.mock("react-router-dom", async (orig) => {
  const actual = await orig<any>();
  return { ...actual, useParams: () => (route.slug ? { slug: route.slug } : {}) };
});
vi.mock("lucide-react", () => ({ Search: () => null, X: () => null }));
vi.mock("../../lib/aquadex/store", async (orig) => {
  const actual = await orig<any>();
  const store = actual.useAquadexStore;
  return {
    useAquadexStore: <T,>(sel?: (s: any) => T): T => (sel ? sel(store.getState()) : store()),
  };
});

const pane = async () => (await import("./SpecimenIndex")).SpecimenIndex;

const nodes = (n: any): any[] => {
  if (Array.isArray(n)) return n.flatMap(nodes);
  if (!n?.props) return [];
  if (typeof n.type === "function") return nodes(n.type(n.props));
  return [n, ...nodes(n.props.children)];
};

describe("SpecimenIndex (11-modifications-01)", () => {
  let real: typeof import("../../lib/aquadex/store").useAquadexStore;

  beforeEach(async () => {
    const mod = await vi.importActual<typeof import("../../lib/aquadex/store")>(
      "../../lib/aquadex/store",
    );
    real = mod.useAquadexStore;
    real.setState(real.getInitialState());
  });

  const renderPane = async (slug?: string) => {
    route.slug = slug;
    const SpecimenIndex = await pane();
    return renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[slug ? `/aquadex/${slug}` : "/aquadex"]}>
          <SpecimenIndex />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  };

  it("draws the entry count, the title and the two search fields", async () => {
    const html = await renderPane();
    expect(html).toContain("entries");
    expect(html).toMatch(/<h2[^>]*>Specimen Index<\/h2>/);
    expect(html).toContain('role="search"');
    expect(html).toContain('aria-label="Search the specimen index"');
    expect(html).toContain("Common name");
    expect(html).toContain("Scientific name");
    const common = html.match(/<input[^>]*id="common-name"[^>]*>/)?.[0] ?? "";
    const sci = html.match(/<input[^>]*id="scientific-name"[^>]*>/)?.[0] ?? "";
    expect(common).toContain('type="search"');
    expect(common).toMatch(/autoComplete="off"/);
    expect(sci).toContain("italic"); // the scientific-name row is the italic one
    expect(common).not.toContain("italic");
  });

  it("offers a neu-btn back to the list only on a specimen's page", async () => {
    expect(await renderPane()).not.toContain("show the list");
    const withSlug = await renderPane("redneon");
    expect(withSlug).toContain("show the list (");
    expect(withSlug).toMatch(/<a[^>]*class="[^"]*neu-btn[^"]*"/);
  });

  it("typing a common name sets the store's nameQuery", async () => {
    const SpecimenIndex = await pane();
    const input = nodes((SpecimenIndex as unknown as (p: unknown) => React.ReactElement)({ children: undefined })).find(
      (n: any) => n?.type === "input" && n?.props?.id === "common-name",
    );
    expect(input).toBeTruthy();
    input.props.onChange({ target: { value: "neon" } });
    expect(real.getState().nameQuery).toBe("neon");
  });

  it("the clear button empties it", async () => {
    const SpecimenIndex = await pane();
    real.getState().setNameQuery("neon");
    const clear = nodes((SpecimenIndex as unknown as (p: unknown) => React.ReactElement)({ children: undefined })).find(
      (n: any) => n?.props?.["aria-label"] === "Clear Common name",
    );
    expect(clear).toBeTruthy();
    clear.props.onClick();
    expect(real.getState().nameQuery).toBe("");
  });
});
