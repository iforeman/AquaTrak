// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";

const event = (id: string, title: string, event_type: string, note: string | null) => ({
  id, tank_id: "t1", event_type, occurred_at: "2026-11-30T10:00:00.000Z", title, subtitle: `${title} details`,
  payload_json: null, photo_path: null, note, source_type: null, source_id: null, created_at: "2026-11-30T10:00:00.000Z",
});
vi.mock("@/lib/repos/ledger", () => ({
  ledgerRepo: { listByTank: async () => [event("1", "Water test", "water_test", "Routine note"), event("2", "Glass cleaned", "water_test", null)] },
}));
const { default: Logbook } = await import("./Logbook");
afterEach(cleanup);

describe("dense Logbook (37-dense-01)", () => {
  it("shows entries as table rows and filters by type, text and notes", async () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/tank/t1/log"]}>
          <Routes><Route path="/tank/:id/log" element={<Logbook />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const table = await screen.findByRole("table", { name: "Logbook entries" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Date", "Event", "Details", "Notes"]);
    const row = within(table).getByRole("row", { name: /Water test/ });
    expect(row.textContent).toContain("Water test details");
    expect(row.textContent).toContain("Routine note");
    expect(container.querySelector("aside, fieldset")).toBeNull();

    const bar = screen.getByRole("group", { name: "Filters" });
    fireEvent.click(within(bar).getByRole("checkbox", { name: /View the notes/ }));
    expect(screen.queryByText("Routine note")).toBeNull();

    fireEvent.change(within(bar).getByRole("searchbox"), { target: { value: "GLASS" } });
    expect(screen.queryByRole("row", { name: /Water test/ })).toBeNull();
    screen.getByRole("row", { name: /Glass cleaned/ });
    fireEvent.change(within(bar).getByRole("searchbox"), { target: { value: "" } });

    fireEvent.click(within(bar).getByRole("button", { name: /^Type: All/ }));
    expect(await screen.findByRole("checkbox", { name: "Multiplication" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByRole("row", { name: /Glass cleaned/ })).toBeNull();
    screen.getByRole("button", { name: "Refresh" });
    screen.getByRole("button", { name: /Add entry/ });
  });
});
