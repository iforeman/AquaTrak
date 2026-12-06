import { afterEach, describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { MyTanks, filterTanks, recordAt } from "./MyTanks";
import type { Tank } from "../lib/types";

const ui = vi.hoisted(() => ({ selectedTankId: null as string | null, setSelectedTankId: () => {} }));
vi.mock("../state/ui", () => ({ useUIStore: (pick: (s: typeof ui) => unknown) => pick(ui) }));

vi.mock("../hooks/useTanks", () => ({
  useTanks: () => ({
    data: [
      {
        id: "river",
        name: "River",
        tank_kit_id: "kit-river",
        plants: "mid",
        is_quarantine: 0,
        is_breeding: 0,
        filtration_config: null,
        ledger_enabled: 1,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "iso",
        name: "Isolated",
        tank_kit_id: "kit-iso",
        plants: "none",
        is_quarantine: 1,
        is_breeding: 0,
        filtration_config: null,
        ledger_enabled: 0,
        created_at: "2026-03-15T00:00:00.000Z",
        updated_at: "2026-03-15T00:00:00.000Z",
      },
    ],
    isLoading: false,
    isError: false,
  }),
  useCreateTank: () => ({ mutate: () => {}, isPending: false }),
}));

const render = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/tanks"]}>
        <Routes>
          <Route path="/tanks" element={<MyTanks />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

afterEach(() => { ui.selectedTankId = null; });

describe("MyTanks screen (look)", () => {
  it("shows the toolbar and a table with both tanks, their types and the five headers", () => {
    const html = render();

    expect(html).toContain('role="toolbar"');

    expect(html).toContain("River");
    expect(html).toContain("Isolated");

    expect(html).toContain("Display");
    expect(html).toContain("Quarantine");

    expect(html).toContain(">Name<");
    expect(html).toContain(">Volume<");
    expect(html).toContain(">Plants<");
    expect(html).toContain(">Type<");
    expect(html).toContain(">Set up<");

    expect(html).toContain("Aquariums");
    expect(html).toContain("Aquarium");
    expect(html).not.toContain("My Tanks");
  });

  it("has one h1, a count badge and a labelled primary Add aquarium button", () => {
    const html = render();
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("2 aquariums");
    expect(html).toMatch(/<button type="button" data-variant="primary" class="neu-btn[^"]*font-semibold[^"]*text-\[var\(--neu-accent\)\][^"]*"><svg.*?<\/svg>Add aquarium<\/button>/);
    expect(html).not.toContain('aria-label="Add tank"');
  });

  it("marks only the selected tank's row", () => {
    ui.selectedTankId = "iso";
    const rows = [...render().matchAll(/<tr [^>]*aria-selected="(true|false)"[^>]*>/g)];
    expect(rows.map((m) => m[1])).toEqual(["false", "true"]);
    expect(rows[1]![0]).toContain("neu-raised");
  });
});

describe("record list helpers", () => {
  const rows = [{ id: "a", name: "River" }, { id: "b", name: "Isolated" }] as Tank[];

  it("filters by name, ignoring case", () => {
    expect(filterTanks(rows, "RIV").map((t) => t.id)).toEqual(["a"]);
    expect(filterTanks(rows, "")).toHaveLength(2);
    expect(filterTanks(rows, "zzz")).toEqual([]);
  });

  it("clamps the record index, and finds nothing in an empty list", () => {
    expect(recordAt(rows, -1)).toBe("a");
    expect(recordAt(rows, 9)).toBe("b");
    expect(recordAt([], 0)).toBeUndefined();
  });
});
