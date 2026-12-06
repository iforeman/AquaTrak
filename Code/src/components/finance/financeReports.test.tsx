// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { BudgetRow } from "../../lib/budget";
import type { Invoice } from "../../lib/repos/invoices";

const m = vi.hoisted(() => ({ rows: vi.fn(), invoices: vi.fn(), suppliers: vi.fn(), customers: vi.fn() }));
vi.mock("../../lib/repos/budget", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/budget")>();
  return { ...o, budgetRepo: { ...o.budgetRepo, allRows: m.rows } };
});
vi.mock("../../lib/repos/invoices", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/invoices")>();
  return { ...o, invoicesRepo: { ...o.invoicesRepo, list: m.invoices } };
});
vi.mock("../../lib/repos/suppliers", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/suppliers")>();
  return { ...o, suppliersRepo: { ...o.suppliersRepo, list: m.suppliers } };
});
vi.mock("../../lib/repos/customers", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/customers")>();
  return { ...o, customersRepo: { ...o.customersRepo, list: m.customers } };
});

import FinancesHub from "../../screens/FinancesHub";
import FinanceOverview from "../../screens/FinanceOverview";
import FinanceReports from "../../screens/FinanceReports";

const y = new Date().getFullYear();
const row = (p: Partial<BudgetRow>): BudgetRow => ({
  kind: "expense", line: "other", label: "x", category: "Other", unitPrice: 1, quantity: 1, dateIso: `${y}-01-15`,
  tankId: null, ...p,
});
const inv = (p: Partial<Invoice>): Invoice =>
  ({
    id: 1, direction: "purchase", number: null, supplier_id: null, customer_id: null, tank_id: null, equipment_id: null,
    issue_date_iso: `${y}-01-01`, due_date_iso: null, total: 0, paid_date_iso: null, warranty_until_iso: null,
    document_path: null, document_name: null, notes: null, created_at: "", updated_at: "", ...p,
  }) as Invoice;

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const show = (el: ReactNode, url = "/") =>
  render(<QueryClientProvider client={qc()}><MemoryRouter initialEntries={[url]}>{el}</MemoryRouter></QueryClientProvider>);
const figure = async (name: string) => {
  await waitFor(() => expect(document.querySelector(`[data-figure="${name}"]`)).not.toBeNull());
  return document.querySelector(`[data-figure="${name}"]`)!.textContent ?? "";
};

beforeEach(() => {
  m.rows.mockResolvedValue([
    row({ supplierId: 3, unitPrice: 10, label: "food" }),
    row({ supplierId: 3, unitPrice: 5, dateIso: `${y}-02-03`, label: "net" }),
    row({ supplierId: 8, unitPrice: 100, label: "other shop" }),
    row({ kind: "income", customerId: 4, unitPrice: 12, quantity: 3, dateIso: `${y}-02-10`, label: "guppies" }),
  ]);
  m.invoices.mockResolvedValue([
    inv({ id: 1, supplier_id: 3, total: 120 }),
    inv({ id: 2, direction: "sale", customer_id: 4, total: 36, paid_date_iso: `${y}-02-10` }),
    inv({ id: 3, direction: "sale", customer_id: 4, total: 20 }),
  ]);
  m.suppliers.mockResolvedValue([{ id: 3, name: "Aqua Shop", hidden: 0 }, { id: 8, name: "Fish World", hidden: 0 }]);
  m.customers.mockResolvedValue([{ id: 4, name: "Bob's Fish Room", hidden: 0 }]);
});
afterEach(cleanup);

describe("Finances accounting (35-build-01 T238.3)", () => {
  it("the hub has Overview, money, invoices, contacts and reports", () => {
    show(<FinancesHub />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Finances");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Overview", "Money in and out", "Invoices", "Contacts", "Reports",
    ]);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/finances/overview",
      "/budget?view=expense", "/budget?view=income",
      "/finances/import", "/finances/rules", "/finances/budgets",
      "/invoices?direction=sale", "/invoices?direction=purchase",
      "/finances/invoices/new", "/finances/profile",
      "/suppliers", "/customers",
      "/finances/reports?party=supplier", "/finances/reports?party=customer",
      "/budget?view=distribution", "/budget?view=totals",
    ]);
    for (const label of ["Overview", "Expenses", "Incomes", "Sales invoices", "Purchase invoices", "Suppliers",
      "Customers", "Supplier report", "Customer report", "Distribution", "Totals"]) {
      screen.getByRole("button", { name: new RegExp(`^About ${label}:`) });
    }
  });

  it("Overview adds up this year's money and what is still owed", async () => {
    show(<FinanceOverview />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Overview/);
    expect(await figure("income")).toMatch(/36\.00/);
    expect(await figure("expense")).toMatch(/115\.00/);
    expect(await figure("net")).toMatch(/79\.00/);
    expect(await figure("receivable")).toMatch(/20\.00/);
    expect(await figure("payable")).toMatch(/120\.00/);
    expect((screen.getByLabelText(/^From/) as HTMLInputElement).value).toBe(`${y}-01-01`);
  });

  it("a supplier report shows that supplier's spending and invoices", async () => {
    show(<FinanceReports />, "/finances/reports?party=supplier");
    const pick = (await screen.findByLabelText(/^Supplier/)) as HTMLSelectElement;
    await screen.findByRole("option", { name: "Aqua Shop" });
    fireEvent.change(pick, { target: { value: "3" } });
    expect(await figure("spent")).toMatch(/15\.00/);
    expect(await figure("invoiced")).toMatch(/120\.00/);
    expect(await figure("paid")).toMatch(/0\.00/);
    expect(await figure("outstanding")).toMatch(/120\.00/);
    screen.getByText("food");
    expect(screen.queryByText("other shop")).toBeNull();
  });

  it("a customer report shows what that customer paid and owes", async () => {
    show(<FinanceReports />, "/finances/reports?party=customer");
    const pick = (await screen.findByLabelText(/^Customer/)) as HTMLSelectElement;
    await screen.findByRole("option", { name: "Bob's Fish Room" });
    fireEvent.change(pick, { target: { value: "4" } });
    expect(await figure("earned")).toMatch(/36\.00/);
    expect(await figure("invoiced")).toMatch(/56\.00/);
    expect(await figure("outstanding")).toMatch(/20\.00/);
  });
});
