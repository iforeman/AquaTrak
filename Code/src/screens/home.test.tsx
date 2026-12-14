// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes, useParams } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTanks } from "../hooks/useTanks";
import { useUIStore } from "../state/ui";
import { Home } from "./Home";

vi.mock("../hooks/useTanks", () => ({ useTanks: vi.fn() }));
vi.mock("./MyTanks", () => ({ MyTanks: () => <button>Add aquarium</button> }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Stub = () => <p>tank {useParams().id}</p>;

function show(ids: string[]) {
  vi.mocked(useTanks).mockReturnValue({ data: ids.map((id) => ({ id })), isLoading: false } as unknown as ReturnType<typeof useTanks>);
  const el = document.createElement("div");
  const root = createRoot(el);
  act(() =>
    root.render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tank/:id" element={<Stub />} />
        </Routes>
      </MemoryRouter>,
    ),
  );
  const text = el.textContent;
  act(() => root.unmount());
  return text;
}

describe("Home", () => {
  beforeEach(() => useUIStore.setState({ selectedTankId: null }));
  afterEach(() => vi.clearAllMocks());

  it("goes to the selected tank when it exists", () => {
    useUIStore.setState({ selectedTankId: "b" });
    expect(show(["a", "b"])).toBe("tank b");
  });

  it("goes to the first tank when nothing is selected", () => {
    expect(show(["a", "b"])).toBe("tank a");
  });

  it("goes to the first tank when the selection is unknown", () => {
    useUIStore.setState({ selectedTankId: "gone" });
    expect(show(["a", "b"])).toBe("tank a");
  });

  it("shows the tank list when there are no tanks", () => {
    expect(show([])).toBe("Add aquarium");
  });
});
