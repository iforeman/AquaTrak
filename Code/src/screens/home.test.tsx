// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes, useParams } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTanks } from "../hooks/useTanks";
import { getDefaultTankId } from "../lib/defaultTank";
import { Home, resetStartupForTests } from "./Home";

vi.mock("../hooks/useTanks", () => ({ useTanks: vi.fn() }));
vi.mock("../lib/defaultTank", async (orig) => ({ ...(await orig<object>()), getDefaultTankId: vi.fn() }));
vi.mock("./Dashboard", () => ({ Dashboard: () => <p>dashboard</p> }));
vi.mock("./MyTanks", () => ({ MyTanks: () => <button>Add aquarium</button> }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Stub = () => <p>tank {useParams().id}</p>;

async function show(ids: string[], visits = 1) {
  vi.mocked(useTanks).mockReturnValue({ data: ids.map((id) => ({ id })), isLoading: false } as unknown as ReturnType<typeof useTanks>);
  let text = "";
  for (let i = 0; i < visits; i++) {
    const el = document.createElement("div");
    const root = createRoot(el);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/tank/:id" element={<Stub />} />
          </Routes>
        </MemoryRouter>,
      );
    });
    text = el.textContent ?? "";
    act(() => root.unmount());
  }
  return text;
}

describe("Home", () => {
  beforeEach(() => resetStartupForTests());
  afterEach(() => vi.clearAllMocks());

  it("opens the default tank on startup", async () => {
    vi.mocked(getDefaultTankId).mockResolvedValue("b");
    expect(await show(["a", "b"])).toBe("tank b");
  });

  it("shows the dashboard when there is no default", async () => {
    vi.mocked(getDefaultTankId).mockResolvedValue(null);
    expect(await show(["a", "b"])).toBe("dashboard");
  });

  it("shows the dashboard on a second visit even with a default", async () => {
    vi.mocked(getDefaultTankId).mockResolvedValue("b");
    expect(await show(["a", "b"], 2)).toBe("dashboard");
  });

  it("shows the tank list when there are no tanks", async () => {
    vi.mocked(getDefaultTankId).mockResolvedValue(null);
    expect(await show([])).toBe("Add aquarium");
  });
});
