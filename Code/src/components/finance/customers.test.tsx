// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Customer } from "../../lib/types";

const { listMock } = vi.hoisted(() => ({ listMock: vi.fn() }));
vi.mock("../../lib/repos/customers", async (orig) => {
  const m = await orig<typeof import("../../lib/repos/customers")>();
  return { ...m, customersRepo: { ...m.customersRepo, list: listMock } };
});

import Customers from "../../screens/Customers";
import { activeModule } from "../ModuleBar";
import HubBackLink from "../HubBackLink";
import BudgetEntryForm from "../budget/BudgetEntryForm";

const customer = (id: number, name: string, city: string) =>
  ({ id, name, city, country: "UK", phone: "0123", url: null, email: "a@b.c", hidden: 0 }) as unknown as Customer;
const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

afterEach(cleanup);

describe("Customers (35-build-01 T238.1)", () => {
  it("lists customers as one-line rows with Edit and Delete", async () => {
    listMock.mockResolvedValue([customer(1, "Bob's Fish Room", "Leeds"), customer(2, "Club auction", "York")]);
    render(<QueryClientProvider client={qc()}><MemoryRouter><Customers /></MemoryRouter></QueryClientProvider>);
    await screen.findByText("Bob's Fish Room");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Customers/);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    for (const li of items) {
      within(li).getByRole("button", { name: "Edit" });
      within(li).getByRole("button", { name: "Delete" });
    }
  });

  it("adding a customer shows only the form with the supplier fields, and Back returns", async () => {
    listMock.mockResolvedValue([customer(1, "Bob's Fish Room", "Leeds")]);
    render(<QueryClientProvider client={qc()}><MemoryRouter><Customers /></MemoryRouter></QueryClientProvider>);
    await screen.findByText("Bob's Fish Room");
    fireEvent.click(screen.getByRole("button", { name: "Add customer" }));
    expect(screen.queryByText("Bob's Fish Room")).toBeNull();
    for (const label of [/^Name/, /Address/, /City/, /Country/, /Phone/, /Email/, /Notes/]) {
      expect(screen.getAllByLabelText(label).length).toBeGreaterThan(0);
    }
    fireEvent.click(screen.getByRole("button", { name: /Back/ }));
    await screen.findByText("Bob's Fish Room");
  });

  it("belongs to the Finances module", () => {
    expect(activeModule("/customers")).toBe("/finances");
    render(<MemoryRouter><HubBackLink pathname="/customers" /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Back to Finances/ }).getAttribute("href")).toBe("/finances");
  });

  it("an income entry picks its customer; an expense does not", async () => {
    listMock.mockResolvedValue([customer(1, "Bob's Fish Room", "Leeds")]);
    render(<QueryClientProvider client={qc()}><MemoryRouter><BudgetEntryForm kind="income" /></MemoryRouter></QueryClientProvider>);
    const select = (await screen.findByLabelText(/^Customer/)) as HTMLSelectElement;
    expect(select.tagName).toBe("SELECT");
    await within(select).findByRole("option", { name: "Bob's Fish Room" });
    cleanup();
    render(<QueryClientProvider client={qc()}><MemoryRouter><BudgetEntryForm kind="expense" /></MemoryRouter></QueryClientProvider>);
    expect(screen.queryByLabelText(/^Customer/)).toBeNull();
  });
});
