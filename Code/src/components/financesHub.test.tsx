// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Supplier } from "../lib/types";
import type { BudgetRow } from "../lib/budget";

const { listMock } = vi.hoisted(() => ({ listMock: vi.fn() }));
vi.mock("../lib/repos/suppliers", async (orig) => {
  const m = await orig<typeof import("../lib/repos/suppliers")>();
  return { ...m, suppliersRepo: { ...m.suppliersRepo, list: listMock } };
});

import { MODULES, activeModule } from "./ModuleBar";
import HubBackLink from "./HubBackLink";
import FinancesHub from "../screens/FinancesHub";
import Suppliers from "../screens/Suppliers";
import BudgetEntries from "./budget/BudgetEntries";

const supplier = (id: number, name: string, city: string) =>
  ({ id, name, city, country: "UK", phone: "0123", url: "https://example.com", hidden: 0 }) as unknown as Supplier;

afterEach(cleanup);

describe("Finances module (34-ui-01 T234)", () => {
  it("the sidebar has one Finances item instead of Budget and Suppliers", () => {
    expect(MODULES.some((m) => m.to === "/budget" || m.to === "/suppliers")).toBe(false);
    expect(MODULES.filter((m) => m.label === "Finances")).toEqual([expect.objectContaining({ to: "/finances" })]);
    for (const p of ["/finances", "/budget", "/suppliers"]) expect(activeModule(p)).toBe("/finances");
  });

  it("the hub groups the money views and suppliers in three titled sections", () => {
    const { container } = render(<MemoryRouter><FinancesHub /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Finances");
    expect(container.querySelector("[data-page]")).not.toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Overview",
      "Money in and out",
      "Invoices",
      "Contacts",
      "Reports",
    ]);
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual([
      "/finances/overview",
      "/budget?view=expense",
      "/budget?view=income",
      "/finances/import",
      "/finances/rules",
      "/finances/budgets",
      "/invoices?direction=sale",
      "/invoices?direction=purchase",
      "/finances/invoices/new",
      "/finances/profile",
      "/suppliers",
      "/customers",
      "/finances/reports?party=supplier",
      "/finances/reports?party=customer",
      "/budget?view=distribution",
      "/budget?view=totals",
    ]);
    for (const label of ["Overview", "Expenses", "Incomes", "Distribution", "Totals", "Suppliers"]) {
      screen.getByRole("button", { name: new RegExp(`^About ${label}:`) });
    }
  });

  it("Budget and Suppliers show ← Back to Finances", () => {
    for (const p of ["/budget", "/suppliers"]) {
      const { unmount } = render(<MemoryRouter><HubBackLink pathname={p} /></MemoryRouter>);
      expect(screen.getByRole("link", { name: /Back to Finances/ }).getAttribute("href")).toBe("/finances");
      unmount();
    }
  });

  it("the entries table's last column explains × and — in a tip", () => {
    const rows = [
      { kind: "expense", id: 1, label: "Food", category: "Food", tankId: null, quantity: 1, dateIso: "2026-01-02", price: 3 },
      { kind: "expense", label: "Neon", category: "Stock", tankId: null, quantity: 2, dateIso: "2026-01-01", price: 1 },
    ] as unknown as BudgetRow[];
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <BudgetEntries kind="expense" rows={rows} />
      </QueryClientProvider>,
    );
    const ths = [...html.matchAll(/<th\b[\s\S]*?<\/th>/g)].map((m) => m[0]);
    const last = ths[ths.length - 1]!;
    expect(last).toMatch(/<button[^>]*aria-label="[^"]*remove[^"]*"/i);
    expect(last).toMatch(/aria-label="[^"]*—[^"]*"/);
  });

  it("Suppliers is a compact list of one-line rows with Edit and Delete on the right", async () => {
    listMock.mockResolvedValue([supplier(1, "Aqua Shop", "Leeds"), supplier(2, "Fish World", "York")]);
    const { container } = render(<Suppliers />);
    await screen.findByText("Aqua Shop");
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    for (const li of items) {
      within(li).getByRole("button", { name: "Edit" });
      within(li).getByRole("button", { name: "Delete" });
    }
    expect(container.querySelector('[data-slot="card-footer"]')).toBeNull();
  });

  it("adding a supplier shows only the form, and Back brings the list back", async () => {
    listMock.mockResolvedValue([supplier(1, "Aqua Shop", "Leeds")]);
    render(<Suppliers />);
    await screen.findByText("Aqua Shop");
    fireEvent.click(screen.getByRole("button", { name: "Add supplier" }));
    expect(screen.queryByText("Aqua Shop")).toBeNull();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: /Back/ }));
    await screen.findByText("Aqua Shop");
  });

  it("editing a supplier also shows only the form", async () => {
    listMock.mockResolvedValue([supplier(1, "Aqua Shop", "Leeds"), supplier(2, "Fish World", "York")]);
    render(<QueryClientProvider client={new QueryClient()}><Suppliers /></QueryClientProvider>); // 39-help-01: the edit view has a history log
    await screen.findByText("Fish World");
    fireEvent.click(within(screen.getAllByRole("listitem")[0]!).getByRole("button", { name: "Edit" }));
    expect(screen.queryByText("Fish World")).toBeNull();
  });
});
