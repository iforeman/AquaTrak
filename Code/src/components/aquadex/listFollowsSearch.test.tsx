// @vitest-environment jsdom
import { StrictMode } from "react";
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { useListFollowsSearch } from "./SpecimenList";
import { useAquadexStore } from "../../lib/aquadex/store";

const Probe = () => {
  useListFollowsSearch();
  return <p data-testid="path">{useLocation().pathname}</p>;
};

const mount = (path: string) =>
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/aquadex" element={<Probe />} />
          <Route path="/aquadex/:slug" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  );

beforeEach(() => {
  useAquadexStore.setState({ filter: "all", nameQuery: "", sciQuery: "" });
  useAquadexStore.getState().resetFacets();
});
afterEach(cleanup);

describe("useListFollowsSearch (34-ui-01 T233)", () => {
  it("opening a specimen page in StrictMode stays on that page", () => {
    mount("/aquadex/neon-tetra");
    expect(screen.getByTestId("path").textContent).toBe("/aquadex/neon-tetra");
  });

  it("a search or filter change behind an open specimen still returns to the list", () => {
    mount("/aquadex/neon-tetra");
    act(() => useAquadexStore.getState().setFilter("plant"));
    expect(screen.getByTestId("path").textContent).toBe("/aquadex");
  });

  it("a facet or name search change does the same", () => {
    mount("/aquadex/neon-tetra");
    act(() => useAquadexStore.getState().setNameQuery("tetra"));
    expect(screen.getByTestId("path").textContent).toBe("/aquadex");
  });
});
