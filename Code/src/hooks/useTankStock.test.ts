import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockLoad } = vi.hoisted(() => ({ mockLoad: vi.fn() }));
vi.mock("../lib/tankLoad", () => ({ loadTankLoad: mockLoad }));
vi.mock("@tanstack/react-query", () => ({ useQuery: (o: unknown) => o }));

import { useTankStock } from "./useTankStock";

describe("useTankStock hook", () => {
  beforeEach(() => mockLoad.mockReset());

  it("keys the query by tank id, loads through loadTankLoad and forwards options", async () => {
    const payload = { items: [], base: 10, max: 12, current: 3, ratio: 0.3, status: "lightly" };
    mockLoad.mockResolvedValue(payload);

    const o = useTankStock("t1", { enabled: false, refetchInterval: 500 }) as unknown as {
      queryKey: unknown[];
      queryFn: () => Promise<unknown>;
      enabled: boolean;
      refetchInterval: number;
    };

    expect(o.queryKey).toEqual(["stock", "t1"]);
    expect(o.enabled).toBe(false);
    expect(o.refetchInterval).toBe(500);
    expect(await o.queryFn()).toEqual(payload);
    expect(mockLoad).toHaveBeenCalledWith("t1");
  });
});
