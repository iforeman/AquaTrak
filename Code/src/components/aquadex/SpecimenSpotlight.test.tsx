import { describe, it, expect, vi, beforeAll } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { IndexEntry } from "../../lib/aquadex/catalog";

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
      if (key?.[0] === "aquadex-spotlight") {
        return { data: view.sources[key[1]] ?? {}, isLoading: false };
      }
      return { data: undefined, isLoading: false };
    },
  };
});
vi.mock("lucide-react", () => ({ Search: () => null, X: () => null }));

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const render = async (slug: string) => {
  const mod = await import("./SpecimenSpotlight");
  const Spotlight = mod.default;
  return renderToStaticMarkup(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[`/aquadex/${slug}`]}>
        <Spotlight slug={slug} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("SpecimenSpotlight (11-modifications-01)", () => {
  const plantSlug = "java-fern";
  const invertSlug = "stomatella";

  beforeAll(async () => {
    const { aquadexIndex, aquadexInverts } = await import(
      "../../lib/aquadex/catalog"
    );
    const { plantCatalog } = await import("../../lib/catalog");
    const rows = await aquadexIndex();

    const plants = await plantCatalog();
    const plant = plants.find((p) => p.name === "Java Fern") ?? plants[0];
    view.sources[plantSlug] = { plant };

    const invert = aquadexInverts().find((r) => r.slug === invertSlug);
    view.sources[invertSlug] = { invert };

    view.rows = rows.filter((r) => r.slug === plantSlug || r.slug === invertSlug);
  });

  it("renders a plant slug: its name and the tank panel", async () => {
    expect(view.rows.some((r) => r.slug === plantSlug)).toBe(true);
    const html = await render(plantSlug);
    expect(html).toContain("Java Fern");
    expect(html).toContain("Pick a tank in the Tank picker");
    expect(html).not.toContain("Plants module");
    expect(html).not.toContain('href="/"');
  });

  it("renders an AquaDex invertebrate slug: its tank panel", async () => {
    expect(view.rows.some((r) => r.slug === invertSlug)).toBe(true);
    const html = await render(invertSlug);
    expect(html).toContain("Pick a tank in the Tank picker");
    expect(html).not.toContain("Not in the stocking catalogue yet");
  });
});
