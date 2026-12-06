import { describe, it, expect } from "vitest";
import { photoMeta, type TankPhotoMeta } from "./tankPhotos";

describe("photoMeta", () => {
  it("round-trips a title containing 'é & /' through decodeURIComponent and JSON.parse", () => {
    const meta: TankPhotoMeta = {
      tank_id: "t1",
      event_type: "photo",
      title: "é & /",
      occurred_at: "2026-10-31T00:00:00Z",
      ext: "jpg",
      note: "café / amp &, slash",
    };

    const parsed = JSON.parse(decodeURIComponent(photoMeta(meta)));

    expect(parsed.title).toBe("é & /");
    expect(parsed.note).toBe("café / amp &, slash");
    expect(parsed.tank_id).toBe("t1");
    expect(parsed.event_type).toBe("photo");
    expect(parsed.occurred_at).toBe("2026-10-31T00:00:00Z");
    expect(parsed.ext).toBe("jpg");
  });
});
