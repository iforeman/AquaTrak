import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { ledgerRepo, logbookRepo } from "./ledger";
import { stockRepo } from "./stock";

vi.mock("../tankPhotos", () => ({
  addPhotoEvent: async (meta: { tank_id: string; event_type: string; title: string; occurred_at: string }) => {
    const { ledgerRepo } = await import("./ledger");
    await ledgerRepo.add(meta.tank_id, {
      event_type: meta.event_type,
      title: meta.title,
      subtitle: null,
      occurred_at: meta.occurred_at,
      payload_json: null,
      photo_path: "images/ab/cd/x.jpg",
      note: null,
      source_type: null,
      source_id: null,
    });
    return "images/ab/cd/x.jpg";
  },
}));

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => {
  vi.restoreAllMocks();
  __resetDb();
});

const meta = {
  tank_id: "t1",
  event_type: "fish_birth",
  title: "Birth",
  occurred_at: "2026-01-01",
  ext: "jpg",
};
const file = new File([new Uint8Array([1])], "x.jpg");

describe("logbookRepo.addPhotoEntryWithEffect", () => {
  it("writes the photo row, then the stock effect", async () => {
    await logbookRepo.addPhotoEntryWithEffect(meta, file, "fish_birth", "Betta", 2);
    expect(await ledgerRepo.listByTank("t1")).toHaveLength(1);
    expect((await stockRepo.listByTank("t1"))[0]!.qty).toBe(2);
  });

  it("deletes the photo row when the stock effect fails, so a retry can't double-count", async () => {
    vi.spyOn(logbookRepo, "applyStockEffect").mockRejectedValue(new Error("stock write failed"));
    await expect(logbookRepo.addPhotoEntryWithEffect(meta, file, "fish_birth", "Betta", 2)).rejects.toThrow(
      "stock write failed",
    );
    expect(await ledgerRepo.listByTank("t1")).toHaveLength(0);
    expect(await stockRepo.listByTank("t1")).toHaveLength(0);
  });
});
