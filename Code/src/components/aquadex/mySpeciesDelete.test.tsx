// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";

const remove = vi.fn();
const list = vi.fn();
vi.mock("../../lib/repos/mySpecies", () => ({
  mySpeciesRepo: { save: vi.fn(), list: (...a: unknown[]) => list(...a), remove: (...a: unknown[]) => remove(...a) },
}));
vi.mock("../../lib/repos/settings", () => ({ settingsRepo: { get: vi.fn(async (_k: string, d: string) => d) } }));

import { MySpeciesForm, MySpeciesActions } from "./MySpeciesForm";
import type { MySpecies } from "../../lib/repos/mySpecies";

const initial = { id: "sp-1", name: "Mine", kind: "fish" } as unknown as MySpecies;
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={["/species"]}>
        <Routes>
          <Route path="/species" element={ui} />
          <Route path="/aquadex" element={<p>AQUADEX PAGE</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("MySpeciesForm Delete", () => {
  beforeEach(() => {
    remove.mockReset().mockResolvedValue(undefined);
    list.mockReset().mockResolvedValue([initial]);
  });
  afterEach(cleanup);

  it("removes the saved record by id after the confirm, then calls onDeleted", async () => {
    const onDeleted = vi.fn();
    const onSaved = vi.fn();
    wrap(<MySpeciesForm initial={initial} onSaved={onSaved} onCancel={vi.fn()} onDeleted={onDeleted} />);
    fireEvent.click(screen.getByRole("button", { name: /^Delete$/ }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(remove).toHaveBeenCalledWith("sp-1");
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("falls back to onSaved when no onDeleted is given", async () => {
    const onSaved = vi.fn();
    wrap(<MySpeciesForm initial={initial} onSaved={onSaved} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /^Delete$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it("a new entry's Delete discards it without calling the repo", async () => {
    const onCancel = vi.fn();
    wrap(<MySpeciesForm onSaved={vi.fn()} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("button", { name: /^Delete$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, discard" }));
    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
    expect(remove).not.toHaveBeenCalled();
  });

  it("deleting from the species page's edit dialog leaves for the Aquadex", async () => {
    wrap(<MySpeciesActions name="Mine" />);
    fireEvent.click(await screen.findByRole("button", { name: /^Edit$/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Delete$/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Yes, delete" }));
    expect(await screen.findByText("AQUADEX PAGE")).toBeTruthy();
    expect(remove).toHaveBeenCalledWith("sp-1");
  });
});
