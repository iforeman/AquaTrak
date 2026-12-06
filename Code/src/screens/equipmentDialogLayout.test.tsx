// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { setDbForTests, __resetDb } from "../lib/db";

vi.mock("../lib/repos/equipment", async (orig) => {
  const m = await orig<typeof import("../lib/repos/equipment")>();
  return { ...m, equipmentRepo: { ...m.equipmentRepo, listAll: async () => [] } };
});
vi.mock("../lib/repos/suppliers", async (orig) => {
  const m = await orig<typeof import("../lib/repos/suppliers")>();
  return { ...m, suppliersRepo: { ...m.suppliersRepo, list: async () => [] } };
});
vi.mock("../lib/repos/lookups", async (orig) => {
  const m = await orig<typeof import("../lib/repos/lookups")>();
  return {
    ...m,
    expenseCategoriesRepo: { ...m.expenseCategoriesRepo, list: async () => [] },
    removalReasonsRepo: { ...m.removalReasonsRepo, list: async () => [] },
  };
});

import { Equipment } from "./Equipment";

describe("Equipment add dialog", () => {
  beforeEach(() => {
    __resetDb();
    setDbForTests({ select: async () => [], execute: async () => ({}) } as never);
  });
  afterEach(cleanup);

  it("opens a dialog holding the form fields and the Back, Delete and Add buttons", async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <Equipment scope="all" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click((await screen.findAllByRole("button", { name: "Add equipment" }))[0]!);
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByText("What is it?")).toBeTruthy();
    expect(within(dlg).getByRole("button", { name: "Back" })).toBeTruthy();
    expect(within(dlg).getByRole("button", { name: "Delete" })).toBeTruthy();
    expect(within(dlg).getByRole("button", { name: "Add equipment" })).toBeTruthy();
  });
});
