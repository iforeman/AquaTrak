// @vitest-environment jsdom
import { describe, it, vi } from "vitest";
import { render as mount, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Logbook from "./Logbook";

vi.mock("@/lib/repos/ledger", () => ({
  ledgerRepo: { listByTank: async () => [] },
}));

const render = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return mount(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/tank/t1/log"]}>
        <Routes>
          <Route path="/tank/:id/log" element={<Logbook />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("Logbook screen (look)", () => {
  it("renders the filters with no events", async () => {
    render();
    screen.getByText("No events to show.");
    screen.getByRole("checkbox", { name: "View the notes" });
    fireEvent.click(screen.getByRole("button", { name: /^Type: All/ }));
    await screen.findByRole("checkbox", { name: "Multiplication" });
    screen.getByRole("checkbox", { name: "Task / Maintenance" });
  });
});
