// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Invoice } from "../../lib/repos/invoices";

const m = vi.hoisted(() => ({
  list: vi.fn(), add: vi.fn(), markPaid: vi.fn(), remove: vi.fn(),
  suppliers: vi.fn(), customers: vi.fn(), confirm: vi.fn(), store: vi.fn(), read: vi.fn(),
}));
vi.mock("../../lib/repos/invoices", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/invoices")>();
  return { ...o, invoicesRepo: { ...o.invoicesRepo, list: m.list, add: m.add, markPaid: m.markPaid, remove: m.remove } };
});
vi.mock("../../lib/repos/suppliers", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/suppliers")>();
  return { ...o, suppliersRepo: { ...o.suppliersRepo, list: m.suppliers } };
});
vi.mock("../../lib/repos/customers", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/customers")>();
  return { ...o, customersRepo: { ...o.customersRepo, list: m.customers } };
});
vi.mock("../../lib/confirm", async (orig) => ({ ...(await orig<typeof import("../../lib/confirm")>()), askConfirm: m.confirm }));
vi.mock("../../lib/documents", async (orig) => ({
  ...(await orig<typeof import("../../lib/documents")>()),
  storeDocument: m.store,
  readInvoice: m.read,
  documentUrl: async (p: string) => `asset://${p}`,
}));

import Invoices from "../../screens/Invoices";
import { activeModule } from "../ModuleBar";

const inv = (p: Partial<Invoice>): Invoice =>
  ({
    id: 1, direction: "sale", number: null, supplier_id: null, customer_id: null, tank_id: null, equipment_id: null,
    issue_date_iso: "2026-01-01", due_date_iso: null, total: 0, paid_date_iso: null, warranty_until_iso: null,
    document_path: null, document_name: null, notes: null, created_at: "2026-01-01", updated_at: "2026-01-01", ...p,
  }) as Invoice;

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const show = (url: string) =>
  render(<QueryClientProvider client={qc()}><MemoryRouter initialEntries={[url]}><Invoices /></MemoryRouter></QueryClientProvider>);

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.suppliers.mockResolvedValue([{ id: 3, name: "Aqua Shop", hidden: 0 }]);
  m.customers.mockResolvedValue([{ id: 4, name: "Bob's Fish Room", hidden: 0 }]);
  m.list.mockImplementation(async (opts?: { direction?: string }) =>
    [
      inv({ id: 1, number: "S-001", customer_id: 4, total: 45.5, due_date_iso: "2020-01-01" }),
      inv({ id: 2, number: "S-002", customer_id: 4, total: 10, due_date_iso: "2099-01-01" }),
      inv({ id: 3, number: "S-003", customer_id: 4, total: 12, paid_date_iso: "2026-01-02" }),
      inv({ id: 9, direction: "purchase", number: "P-100", supplier_id: 3, total: 120, document_path: "documents/a/b/c.pdf", document_name: "c.pdf" }),
    ].filter((i) => !opts?.direction || i.direction === opts.direction),
  );
});
afterEach(cleanup);

const rowOf = async (text: string) => (await screen.findByText(text)).closest("tr") as HTMLElement;

describe("Invoices (35-build-01 T238.2)", () => {
  it("is part of Finances and opens on the tab ?direction= names", async () => {
    expect(activeModule("/invoices")).toBe("/finances");
    show("/invoices?direction=purchase");
    expect(screen.getByRole("tab", { name: "Purchases" }).getAttribute("aria-selected")).toBe("true");
    const row = await rowOf("P-100");
    within(row).getByText("Aqua Shop");
    within(row).getByRole("button", { name: /View/ });
    expect(screen.queryByText("S-001")).toBeNull();
  });

  it("sales show the customer, the amount and Overdue / Pending / Paid", async () => {
    show("/invoices");
    expect(screen.getByRole("tab", { name: "Sales" }).getAttribute("aria-selected")).toBe("true");
    const r1 = await rowOf("S-001");
    within(r1).getByText("Bob's Fish Room");
    expect(r1.textContent).toMatch(/45\.50/);
    within(r1).getByText("Overdue");
    within(await rowOf("S-002")).getByText("Pending");
    const r3 = await rowOf("S-003");
    within(r3).getByText("Paid");
    expect(within(r3).queryByRole("button", { name: /Mark paid/ })).toBeNull();
  });

  it("Mark paid pays it today; Delete asks first", async () => {
    m.markPaid.mockResolvedValue(inv({ id: 2 }));
    m.confirm.mockResolvedValue(true);
    m.remove.mockResolvedValue(undefined);
    show("/invoices");
    const r2 = await rowOf("S-002");
    fireEvent.click(within(r2).getByRole("button", { name: /Mark paid/ }));
    await waitFor(() => expect(m.markPaid).toHaveBeenCalledWith(2, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)));
    fireEvent.click(within(r2).getByRole("button", { name: /Delete/ }));
    await waitFor(() => expect(m.remove).toHaveBeenCalledWith(2));
    expect(m.confirm).toHaveBeenCalledWith(expect.stringMatching(/cannot be undone/));
  });

  it("a supplier's invoice photo is read by AI into the form, then stored and saved with it", async () => {
    m.read.mockResolvedValue({ supplier: "aqua shop", number: "INV-7", issue_date: "2026-03-01", total: 19.99, warranty_until: "2028-03-01" });
    m.store.mockResolvedValue({ path: "documents/x/y/z.jpg", name: "inv.jpg" });
    m.add.mockResolvedValue(inv({ id: 20, direction: "purchase" }));
    show("/invoices?direction=purchase");
    await rowOf("P-100");
    fireEvent.click(screen.getByRole("button", { name: "Add invoice" }));
    const file = screen.getByLabelText(/Invoice file/) as HTMLInputElement;
    expect(file.type).toBe("file");
    expect(file.accept).toContain("application/pdf");
    const photo = new File([new Uint8Array([0xff, 0xd8, 0xff])], "inv.jpg", { type: "image/jpeg" });
    fireEvent.change(file, { target: { files: [photo] } });
    fireEvent.click(await screen.findByRole("button", { name: /Read with AI/ }));
    await waitFor(() => expect((screen.getByLabelText(/^Number/) as HTMLInputElement).value).toBe("INV-7"));
    expect((screen.getByLabelText(/^Total/) as HTMLInputElement).value).toBe("19.99");
    expect((screen.getByLabelText(/^Issue date/) as HTMLInputElement).value).toBe("2026-03-01");
    expect((screen.getByLabelText(/^Warranty until/) as HTMLInputElement).value).toBe("2028-03-01");
    expect((screen.getByLabelText(/^Supplier/) as HTMLSelectElement).value).toBe("3");
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
    await waitFor(() => expect(m.add).toHaveBeenCalled());
    expect(m.store).toHaveBeenCalledWith(photo);
    expect(m.add).toHaveBeenCalledWith(expect.objectContaining({
      direction: "purchase", supplier_id: 3, number: "INV-7", total: 19.99, issue_date_iso: "2026-03-01",
      warranty_until_iso: "2028-03-01", document_path: "documents/x/y/z.jpg", document_name: "inv.jpg",
    }));
  });

  it("a sales invoice form names a customer, not a supplier", async () => {
    show("/invoices?direction=sale");
    await rowOf("S-001");
    fireEvent.click(screen.getByRole("button", { name: "Add invoice" }));
    await within(screen.getByLabelText(/^Customer/)).findByRole("option", { name: "Bob's Fish Room" });
    expect(screen.queryByLabelText(/^Supplier/)).toBeNull();
  });
});
