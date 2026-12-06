// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Invoice } from "../../lib/repos/invoices";

const m = vi.hoisted(() => ({ forEq: vi.fn(), add: vi.fn(), remove: vi.fn(), confirm: vi.fn(), store: vi.fn(), read: vi.fn() }));
vi.mock("../../lib/repos/invoices", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/invoices")>();
  return { ...o, invoicesRepo: { ...o.invoicesRepo, listForEquipment: m.forEq, add: m.add, remove: m.remove } };
});
vi.mock("../../lib/confirm", async (orig) => ({ ...(await orig<typeof import("../../lib/confirm")>()), askConfirm: m.confirm }));
vi.mock("../../lib/documents", async (orig) => ({
  ...(await orig<typeof import("../../lib/documents")>()),
  storeDocument: m.store,
  readInvoice: m.read,
  documentUrl: async (p: string) => `asset://${p}`,
}));

import EquipmentInvoices from "./EquipmentInvoices";
import equipmentSrc from "../../screens/Equipment.tsx?raw";

const inv = (p: Partial<Invoice>): Invoice =>
  ({
    id: 1, direction: "purchase", number: null, supplier_id: 3, customer_id: null, tank_id: "t1", equipment_id: 5,
    issue_date_iso: "2026-01-05", due_date_iso: null, total: 120, paid_date_iso: null, warranty_until_iso: null,
    document_path: null, document_name: null, notes: null, created_at: "", updated_at: "", ...p,
  }) as Invoice;

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const show = (onWarranty = vi.fn()) => {
  render(
    <QueryClientProvider client={qc()}>
      <EquipmentInvoices equipmentId={5} supplierId={3} tankId="t1" price={120} purchaseDateIso="2026-01-05" onWarranty={onWarranty} />
    </QueryClientProvider>,
  );
  return onWarranty;
};

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
});
afterEach(cleanup);

describe("Equipment invoices and warranty (35-build-01 T239)", () => {
  it("lists the attached invoices with their warranty and a View button", async () => {
    m.forEq.mockResolvedValue([
      inv({ id: 1, document_path: "documents/a/b/c.pdf", document_name: "receipt.pdf", warranty_until_iso: "2028-01-05" }),
    ]);
    show();
    const item = (await screen.findByText("receipt.pdf")).closest("li") as HTMLElement;
    expect(item.textContent).toMatch(/2028-01-05|5 Jan 2028|05\/01\/2028|01\/05\/2028/);
    within(item).getByRole("button", { name: /View/ });
    expect(m.forEq).toHaveBeenCalledWith(5);
  });

  it("attaching a scanned invoice stores it, saves it for this equipment and passes on the warranty", async () => {
    m.forEq.mockResolvedValue([]);
    m.read.mockResolvedValue({ supplier: null, number: "A-1", issue_date: null, total: null, warranty_until: "2029-02-01" });
    m.store.mockResolvedValue({ path: "documents/q/r/s.jpg", name: "scan.jpg" });
    m.add.mockResolvedValue(inv({ id: 7 }));
    const onWarranty = show();
    fireEvent.click(await screen.findByRole("button", { name: /Attach invoice/ }));
    expect((screen.getByLabelText(/^Total/) as HTMLInputElement).value).toBe("120");
    expect((screen.getByLabelText(/^Issue date/) as HTMLInputElement).value).toBe("2026-01-05");
    const file = screen.getByLabelText(/Invoice file/) as HTMLInputElement;
    const scan = new File([new Uint8Array([0xff, 0xd8, 0xff])], "scan.jpg", { type: "image/jpeg" });
    fireEvent.change(file, { target: { files: [scan] } });
    fireEvent.click(await screen.findByRole("button", { name: /Read with AI/ }));
    await waitFor(() => expect((screen.getByLabelText(/^Warranty until/) as HTMLInputElement).value).toBe("2029-02-01"));
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
    await waitFor(() => expect(m.add).toHaveBeenCalled());
    expect(m.store).toHaveBeenCalledWith(scan);
    expect(m.add).toHaveBeenCalledWith(expect.objectContaining({
      direction: "purchase", equipment_id: 5, supplier_id: 3, tank_id: "t1", total: 120, issue_date_iso: "2026-01-05",
      number: "A-1", warranty_until_iso: "2029-02-01", document_path: "documents/q/r/s.jpg", document_name: "scan.jpg",
    }));
    expect(onWarranty).toHaveBeenCalledWith("2029-02-01");
  });

  it("the equipment form shows the invoices of a saved item", () => {
    expect(equipmentSrc).toMatch(/<EquipmentInvoices\b/);
    expect(equipmentSrc).toMatch(/onWarranty=\{/);
  });
});
