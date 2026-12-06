// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import customersSrc from "../../screens/Customers.tsx?raw";
import suppliersSrc from "../../screens/Suppliers.tsx?raw";
import overviewSrc from "../../screens/FinanceOverview.tsx?raw";
import notifySrc from "../../lib/notifications.ts?raw";

const m = vi.hoisted(() => ({ notes: vi.fn(), reminders: vi.fn(), addNote: vi.fn(), addReminder: vi.fn(), done: vi.fn() }));
vi.mock("../../lib/repos/contactLog", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/contactLog")>();
  return { ...o, contactLogRepo: { ...o.contactLogRepo, notes: m.notes, reminders: m.reminders, addNote: m.addNote, addReminder: m.addReminder, done: m.done } };
});

import ContactLog from "./ContactLog";

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const setup = () => {
  m.notes.mockResolvedValue([
    { id: 2, party: "customer", party_id: 1, date_iso: "2026-11-05", kind: "order", text: "Collected 10 guppies", created_at: "" },
    { id: 1, party: "customer", party_id: 1, date_iso: "2026-11-01", kind: "call", text: "Wants guppies", created_at: "" },
  ]);
  m.reminders.mockResolvedValue([{ id: 9, party: "customer", party_id: 1, due_iso: "2026-12-20", text: "Fry ready", done_iso: null, created_at: "" }]);
  m.addNote.mockResolvedValue({ id: 3 }); m.addReminder.mockResolvedValue({ id: 10 }); m.done.mockResolvedValue(undefined);
  render(<QueryClientProvider client={qc()}><ContactLog party="customer" partyId={1} name="Bob" /></QueryClientProvider>);
};

describe("ContactLog (39-help-01 T263.3)", () => {
  it("shows the history newest first and the open reminders", async () => {
    setup();
    await screen.findByText("Collected 10 guppies");
    const items = screen.getAllByText(/Collected 10 guppies|Wants guppies/).map((e) => e.textContent);
    expect(items).toEqual(["Collected 10 guppies", "Wants guppies"]);
    await screen.findByText("Fry ready");
  });

  it("adds a note of a chosen type", async () => {
    setup();
    await screen.findByText("Wants guppies");
    const type = screen.getByLabelText(/^Type/) as HTMLSelectElement;
    expect([...type.options].map((o) => o.value)).toEqual(["note", "call", "email", "meeting", "order"]);
    fireEvent.change(type, { target: { value: "email" } });
    fireEvent.change(screen.getByLabelText(/What happened/), { target: { value: "Sent price list" } });
    fireEvent.click(screen.getByRole("button", { name: /Add note/ }));
    await waitFor(() => expect(m.addNote).toHaveBeenCalledWith(expect.objectContaining({ party: "customer", party_id: 1, kind: "email", text: "Sent price list" })));
  });

  it("adds a reminder and ticks one off", async () => {
    setup();
    await screen.findByText("Fry ready");
    fireEvent.change(screen.getByLabelText(/Remind me on/), { target: { value: "2027-01-10" } });
    fireEvent.change(screen.getByLabelText(/^Reminder/), { target: { value: "Ask about plants" } });
    fireEvent.click(screen.getByRole("button", { name: /Add reminder/ }));
    await waitFor(() => expect(m.addReminder).toHaveBeenCalledWith(expect.objectContaining({ party: "customer", party_id: 1, due_iso: "2027-01-10", text: "Ask about plants" })));
    fireEvent.click(screen.getByLabelText("Done: Fry ready"));
    await waitFor(() => expect(m.done).toHaveBeenCalledWith(9, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)));
  });
});

describe("wiring", () => {
  it("customers and suppliers show the log and warn about duplicates; due reminders surface", () => {
    for (const src of [customersSrc, suppliersSrc]) {
      expect(src).toMatch(/<ContactLog\b/);
      expect(src).toMatch(/contactDuplicates/);
    }
    expect(overviewSrc).toMatch(/contactLogRepo\.due/);
    expect(notifySrc).toMatch(/contactLogRepo/);
  });
});
