// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const navigate = vi.fn();
const deleteTank = vi.fn();
vi.mock("react-router-dom", async (orig) => ({
  ...(await orig<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));
vi.mock("../lib/repos/tanks", () => ({ deleteTank: (...a: unknown[]) => deleteTank(...a) }));

import { DeleteTankDialog } from "./DeleteTankDialog";

describe("DeleteTankDialog", () => {
  afterEach(cleanup);

  it("deletes, then navigates home, then invalidates the queries", async () => {
    navigate.mockReset();
    deleteTank.mockReset().mockResolvedValue(undefined);
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries").mockResolvedValue(undefined);
    render(
      <QueryClientProvider client={qc}>
        <DeleteTankDialog tank={{ id: "t1", name: "Reef" }} open onOpenChange={() => undefined} />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText(/Type the aquarium/), { target: { value: "Reef" } });
    fireEvent.click(screen.getByRole("button", { name: "Delete aquarium" }));
    await waitFor(() => expect(invalidate).toHaveBeenCalled());
    expect(deleteTank).toHaveBeenCalledWith("t1");
    expect(navigate).toHaveBeenCalledWith("/tanks");
    expect(navigate.mock.invocationCallOrder[0]).toBeLessThan(invalidate.mock.invocationCallOrder[0]!);
  });
});
