import { describe, it, expect, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { DEFAULT_PROFILE } from "../lib/waterProfile";
import { useWaterProfile } from "./useWaterProfile";

const qc = new QueryClient();
const saveProfile = vi.hoisted(() => vi.fn());

vi.mock("@tanstack/react-query", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => qc,
  useQuery: () => ({ data: undefined, isSuccess: true }),
}));
vi.mock("../lib/waterProfile", async (orig) => ({
  ...(await orig<typeof import("../lib/waterProfile")>()),
  saveProfile,
}));

describe("useWaterProfile.save", () => {
  it("keeps the new profile when the save works", async () => {
    saveProfile.mockResolvedValueOnce(undefined);
    const next = { ...DEFAULT_PROFILE };
    await useWaterProfile("t1").save(next);
    expect(qc.getQueryData(["water-profile", "t1"])).toBe(next);
  });

  it("rolls the cache back when saveProfile fails", async () => {
    const before = { ...DEFAULT_PROFILE };
    qc.setQueryData(["water-profile", "t2"], before);
    saveProfile.mockRejectedValueOnce(new Error("disk"));
    await expect(useWaterProfile("t2").save({ ...DEFAULT_PROFILE })).rejects.toThrow("disk");
    expect(qc.getQueryData(["water-profile", "t2"])).toBe(before);
  });
});
