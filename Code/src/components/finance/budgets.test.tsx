// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, within, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import appSrc from "../../App.tsx?raw";
import hubSrc from "../../screens/FinancesHub.tsx?raw";

const m = vi.hoisted(() => ({ budgets: vi.fn(), setBudget: vi.fn(), cats: vi.fn(), rows: vi.fn() }));
vi.mock("../../lib/repos/spending", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/spending")>();
  return { ...o, categoryBudgetsRepo: { ...o.categoryBudgetsRepo, list: m.budgets, set: m.setBudget } };
});
vi.mock("../../lib/repos/lookups", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/lookups")>();
  return { ...o, expenseCategoriesRepo: { ...o.expenseCategoriesRepo, list: m.cats } };
});
vi.mock("../../lib/repos/budget", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/budget")>();
  return { ...o, budgetRepo: { ...o.budgetRepo, allRows: m.rows } };
});

import Budgets from "../../screens/Budgets";

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const row = (dateIso: string, label: string, category: string, categoryId: number | null, total: number, kind: "expense" | "income" = "expense") =>
  ({ kind, line: "other", label, category, categoryId, unitPrice: total, quantity: 1, dateIso, tankId: null, id: 1 });

const setup = () => {
  m.budgets.mockResolvedValue([{ category_id: 7, monthly: 20 }]);
  m.cats.mockResolvedValue([{ id: 7, name: "Fish food", sort: 0 }, { id: 8, name: "Electricity", sort: 1 }]);
  m.rows.mockResolvedValue([
    row("2026-11-03", "Flakes", "Fish food", 7, 12), row("2026-11-20", "Pellets", "Fish food", 7, 5),
    row("2026-10-12", "Frozen", "Fish food", 7, 10), row("2026-11-05", "Heater power", "Electricity", 8, 40),
    row("2026-11-06", "Sold fry", "", null, 30, "income"),
    row("2026-08-03", "Food club", "Fish food", 7, 9.99), row("2026-09-02", "Food club", "Fish food", 7, 9.99), row("2026-10-03", "Food club", "Fish food", 7, 9.99),
  ]);
  m.setBudget.mockResolvedValue(undefined);
  render(<QueryClientProvider client={qc()}><MemoryRouter><Budgets initialMonth="2026-11" compareWith="2026-10" /></MemoryRouter></QueryClientProvider>);
};

describe("Budgets (39-help-01 T263.2)", () => {
  it("shows each budget's progress for the month", async () => {
    setup();
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/Budgets/);
    const bar = await screen.findByRole("progressbar", { name: /Fish food/ });
    expect(bar.getAttribute("aria-valuenow")).toBe("85");
    expect(bar.closest("li, tr, div")!.textContent).toMatch(/17\.00/);
  });

  it("saves a monthly budget when a field changes", async () => {
    setup();
    const input = await screen.findByLabelText("Monthly budget for Electricity");
    fireEvent.change(input, { target: { value: "30" } });
    fireEvent.blur(input);
    await waitFor(() => expect(m.setBudget).toHaveBeenCalledWith(8, 30));
  });

  it("compares the month with another, per category", async () => {
    setup();
    const table = await screen.findByRole("table", { name: /Compare/ });
    const fish = within(table).getByText("Fish food").closest("tr")!;
    expect(fish.textContent).toMatch(/19\.99/); // October: 10 + 9.99
    expect(fish.textContent).toMatch(/17\.00/); // November
  });

  it("lists recurring costs and offers the exports", async () => {
    setup();
    const section = (await screen.findByRole("heading", { name: /Recurring costs/ })).closest("section")!;
    within(section).getByText(/Food club/i);
    within(section).getByText(/every month/i);
    for (const name of [/Export CSV/, /Export Excel/, /Print/]) screen.getByRole("button", { name });
  });
});

describe("wiring", () => {
  it("has a route and a hub card", () => {
    expect(appSrc).toMatch(/path="\/finances\/budgets"/);
    expect(hubSrc).toMatch(/'\/finances\/budgets'/);
  });
});
