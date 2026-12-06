// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import appSrc from "../../App.tsx?raw";
import hubSrc from "../../screens/FinancesHub.tsx?raw";
import invoicesSrc from "../../screens/Invoices.tsx?raw";

const m = vi.hoisted(() => ({ customers: vi.fn(), get: vi.fn(), save: vi.fn(), list: vi.fn(), set: vi.fn() }));
vi.mock("../../lib/repos/customers", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/customers")>();
  return { ...o, customersRepo: { ...o.customersRepo, list: m.customers } };
});
vi.mock("../../lib/repos/settings", () => ({ settingsRepo: { get: m.get, set: m.set } }));
vi.mock("../../lib/repos/invoices", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/invoices")>();
  return { ...o, invoicesRepo: { ...o.invoicesRepo, saveWithLines: m.save, list: m.list } };
});

import InvoiceMaker from "../../screens/InvoiceMaker";
import FinanceProfile from "../../screens/FinanceProfile";

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const profile = { name: "Ian's Fish Room", address: "1 Pond Lane", email: "fish@example.com", phone: "", payment_details: "Sort code 00-00-00", invoice_prefix: "FR", logo: "" };

describe("Invoice maker (39-help-01 T263.4)", () => {
  it("builds an invoice with a live preview and saves it", async () => {
    m.customers.mockResolvedValue([{ id: 1, name: "Bob", hidden: 0 }]);
    m.get.mockImplementation(async (key: string, fallback: string) => (key === "finance.profile" ? JSON.stringify(profile) : fallback));
    m.list.mockResolvedValue([]);
    m.save.mockResolvedValue({ id: 5, number: "FR-2026-001" });
    render(
      <QueryClientProvider client={qc()}>
        <MemoryRouter initialEntries={["/finances/invoices/new"]}>
          <Routes><Route path="/finances/invoices/new" element={<InvoiceMaker />} /><Route path="/finances/invoices/:id" element={<p>saved</p>} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const customer = (await screen.findByLabelText(/^Customer/)) as HTMLSelectElement;
    await within(customer).findByRole("option", { name: "Bob" });
    fireEvent.change(customer, { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Description 1"), { target: { value: "Guppy" } });
    fireEvent.change(screen.getByLabelText("Quantity 1"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Unit price 1"), { target: { value: "2.5" } });
    fireEvent.click(screen.getByRole("button", { name: /Add line/ }));
    fireEvent.change(screen.getByLabelText("Description 2"), { target: { value: "Bag" } });
    fireEvent.change(screen.getByLabelText("Quantity 2"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Unit price 2"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText(/Discount %/), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText(/Tax %/), { target: { value: "20" } });

    const preview = screen.getByRole("region", { name: /Invoice preview/ });
    await within(preview).findByText(/Ian's Fish Room/);
    within(preview).getByText(/Bob/);
    within(preview).getByText(/Guppy/);
    within(preview).getByText(/Sort code 00-00-00/);
    expect(preview.textContent).toMatch(/28\.08/);

    screen.getByRole("button", { name: /Print \/ Save as PDF/ });
    fireEvent.click(screen.getByRole("button", { name: /Save invoice/ }));
    await waitFor(() => expect(m.save).toHaveBeenCalledTimes(1));
    const [input, lines] = m.save.mock.calls[0]!;
    expect(input).toMatchObject({ direction: "sale", customer_id: 1, discount_pct: 10, tax_pct: 20 });
    expect(lines).toEqual([
      expect.objectContaining({ description: "Guppy", quantity: 10, unit_price: 2.5 }),
      expect.objectContaining({ description: "Bag", quantity: 1, unit_price: 1 }),
    ]);
  });

  it("edits the keeper's own details", async () => {
    m.get.mockResolvedValue(JSON.stringify(profile));
    m.set.mockResolvedValue(undefined);
    render(<QueryClientProvider client={qc()}><MemoryRouter><FinanceProfile /></MemoryRouter></QueryClientProvider>);
    const name = (await screen.findByLabelText(/^Name/)) as HTMLInputElement;
    await waitFor(() => expect(name.value).toBe("Ian's Fish Room"));
    for (const label of [/Address/, /Email/, /Phone/, /Payment details/, /Invoice prefix/, /Logo/]) screen.getByLabelText(label);
    fireEvent.change(screen.getByLabelText(/Invoice prefix/), { target: { value: "IFR" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
    await waitFor(() => expect(m.set).toHaveBeenCalledWith("finance.profile", expect.stringContaining('"invoice_prefix":"IFR"')));
  });
});

describe("wiring", () => {
  it("has routes, hub cards and status badges on the list", () => {
    expect(appSrc).toMatch(/path="\/finances\/invoices\/new"/);
    expect(appSrc).toMatch(/path="\/finances\/invoices\/:id"/);
    expect(appSrc).toMatch(/path="\/finances\/profile"/);
    expect(hubSrc).toMatch(/'\/finances\/invoices\/new'/);
    expect(hubSrc).toMatch(/'\/finances\/profile'/);
    expect(invoicesSrc).toMatch(/invoiceStatus/);
    expect(invoicesSrc).toMatch(/duplicate/);
  });
});
