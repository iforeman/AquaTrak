// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { setDbForTests, __resetDb } from "../lib/db";

const listPantry = vi.fn();
const getTank = vi.fn();

vi.mock("../lib/repos/supplies", async (orig) => {
  const m = await orig<typeof import("../lib/repos/supplies")>();
  return { ...m, suppliesRepo: { ...m.suppliesRepo, listPantry: (...a: unknown[]) => listPantry(...a) } };
});
vi.mock("../lib/repos/tanks", async (orig) => {
  const m = await orig<typeof import("../lib/repos/tanks")>();
  return { ...m, tanksRepo: { ...m.tanksRepo, get: (...a: unknown[]) => getTank(...a) } };
});

import { Supplies } from "./Supplies";

const supply = (id: number, name: string) =>
  ({ id, tank_id: null, category: "other", product_name: name, opened_date_iso: null, expiry_date_iso: null,
    price_paid: null, notes: "", created_at: "2026-01-01", is_archived: 0, supplier_id: null, source_url: null,
    expense_category_id: null, in_stock: 1, quantity_left: null, quantity_unit: null }) as never;

function mount(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/tank/t1/pantry"]}>
        <Routes>
          <Route path="/tank/:id/pantry" element={<Supplies />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Supplies rows via React Query (STATE-34.0)", () => {
  beforeEach(() => {
    __resetDb();
    setDbForTests({ select: async () => [], execute: async () => ({}) } as never);
    getTank.mockResolvedValue({ id: "t1", name: "Tank" });
    listPantry.mockReset();
  });
  afterEach(cleanup);

  it("re-reads the pantry rows when the ['pantry'] key is invalidated", async () => {
    listPantry.mockResolvedValue([supply(1, "Old conditioner")]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mount(client);
    expect(await screen.findByText("Old conditioner")).toBeTruthy();

    listPantry.mockResolvedValue([supply(2, "New conditioner")]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["pantry"] });
    });
    await waitFor(() => expect(screen.getByText("New conditioner")).toBeTruthy());
    expect(screen.queryByText("Old conditioner")).toBeNull();
  });

  it("shows the error when listPantry rejects", async () => {
    listPantry.mockRejectedValue(new Error("pantry read failed"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mount(client);
    expect(await screen.findByText("pantry read failed")).toBeTruthy();
  });
});
