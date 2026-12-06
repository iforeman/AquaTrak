// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { setDbForTests, __resetDb } from "../lib/db";

const listPantry = vi.fn();
const archive = vi.fn();

vi.mock("../lib/repos/supplies", async (orig) => {
  const m = await orig<typeof import("../lib/repos/supplies")>();
  return {
    ...m,
    suppliesRepo: {
      ...m.suppliesRepo,
      listPantry: (...a: unknown[]) => listPantry(...a),
      archive: (...a: unknown[]) => archive(...a),
    },
  };
});
vi.mock("../lib/repos/tanks", async (orig) => {
  const m = await orig<typeof import("../lib/repos/tanks")>();
  return { ...m, tanksRepo: { ...m.tanksRepo, get: async () => ({ id: "t1", name: "Tank" }) } };
});

import { Supplies } from "./Supplies";

const supply = (id: number, name: string) =>
  ({ id, tank_id: null, category: "other", product_name: name, opened_date_iso: null, expiry_date_iso: null,
    price_paid: null, notes: "", created_at: "2026-01-01", is_archived: 0, supplier_id: null, source_url: null,
    expense_category_id: null, in_stock: 1, quantity_left: null, quantity_unit: null }) as never;

function mount() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/tank/t1/pantry"]}>
        <Routes>
          <Route path="/tank/:id/pantry" element={<Supplies />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Supplies (Pantry) screen", () => {
  beforeEach(() => {
    __resetDb();
    setDbForTests({ select: async () => [], execute: async () => ({}) } as never);
    listPantry.mockReset().mockResolvedValue([supply(7, "Flake food")]);
    archive.mockReset().mockResolvedValue(undefined);
  });
  afterEach(cleanup);

  it("is headed Pantry", async () => {
    mount();
    expect(await screen.findByRole("heading", { name: "Pantry" })).toBeTruthy();
  });

  it("Delete in the edit dialog, once confirmed, archives that supply", async () => {
    mount();
    await screen.findByText("Flake food");
    fireEvent.click(screen.getByRole("button", { name: /^Edit$/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Delete$/ }));
    expect(archive).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(archive).toHaveBeenCalledWith(7));
  });
});
