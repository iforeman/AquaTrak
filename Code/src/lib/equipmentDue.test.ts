import { describe, it, expect } from "vitest";
import {
  DEFAULT_SERVICE_DAYS,
  dueStatus,
  serviceBucket,
  type EquipmentLike,
} from "./equipmentDue";

const NOW = new Date("2026-06-15T12:00:00Z");

function mk(over: Partial<EquipmentLike> = {}): EquipmentLike {
  return {
    category: "Other",
    name: "Unknown device",
    last_serviced_iso: null,
    purchase_date_iso: null,
    created_at: "2026-06-15T00:00:00Z",
    ...over,
  };
}

describe("serviceBucket — kind from category + name (first match wins)", () => {
  it("puts a canister in 'filter' (not 'pump' or 'media')", () => {
    expect(serviceBucket(mk({ category: "Filtration", name: "Canister Filter" }))).toBe(
      "filter",
    );
  });

  it("put 'filter media' in 'media' (media beats the generic filter)", () => {
    expect(serviceBucket(mk({ category: "Filtration", name: "Filter Media" }))).toBe(
      "media",
    );
  });

  it("detects heater / light / pump by substring", () => {
    expect(serviceBucket(mk({ name: "External Heater" }))).toBe("heater");
    expect(serviceBucket(mk({ name: "LED Light" }))).toBe("light");
    expect(serviceBucket(mk({ name: "Sump Pump" }))).toBe("pump");
    expect(serviceBucket(mk({ name: "Bio Media Ball" }))).toBe("media");
  });

  it("falls back to 'other' for an unrecognised part", () => {
    expect(serviceBucket(mk({ name: "Thermometer" }))).toBe("other");
  });
});

describe("DEFAULT_SERVICE_DAYS", () => {
  it("is the fixed interval table (filter < media < pump < other < heater = light)", () => {
    expect(DEFAULT_SERVICE_DAYS).toEqual({
      filter: 30,
      media: 90,
      pump: 180,
      heater: 730,
      light: 1095,
      other: 180,
    });
  });
});

describe("dueStatus", () => {
  it("is overdue when the last service plus its interval is before now", () => {
    const s = dueStatus(
      mk({ name: "Filter", last_serviced_iso: "2026-05-01", purchase_date_iso: "2026-01-01" }),
      NOW,
    );
    expect(s.kind).toBe("filter");
    expect(s.intervalDays).toBe(30);
    expect(s.nextDue).toBe("2026-05-31");
    expect(s.daysToDue).toBe(-15);
    expect(s.overdue).toBe(true);
    expect(s.detail).toContain("Serviced");
  });

  it("uses the purchase date when never serviced, and is not overdue if fresh", () => {
    const s = dueStatus(
      mk({ name: "Canister Filter", purchase_date_iso: "2026-06-15" }),
      NOW,
    );
    expect(s.kind).toBe("filter");
    expect(s.nextDue).toBe("2026-07-15");
    expect(s.daysToDue).toBe(30);
    expect(s.overdue).toBe(false);
    expect(s.detail).toContain("Bought");
  });

  it("falls back to created_at when neither service nor purchase is known", () => {
    const s = dueStatus(mk({ name: "Mystery Gadget" }), NOW);
    expect(s.kind).toBe("other");
    expect(s.intervalDays).toBe(180);
    expect(s.overdue).toBe(false);
    expect(s.daysToDue).toBe(180);
    expect(s.detail).toContain("Added");
  });

  it("prefers last_serviced over purchase_date when both are set", () => {
    const s = dueStatus(
      mk({ name: "Heater", last_serviced_iso: "2026-06-01", purchase_date_iso: "2020-01-01" }),
      NOW,
    );
    expect(s.kind).toBe("heater");
    expect(s.intervalDays).toBe(730);
    expect(s.overdue).toBe(false);
    expect(s.nextDue.length).toBe(10);
  });

  it("reports a heater (730-day interval) as overdue when well past due", () => {
    const s = dueStatus(
      mk({ name: "Heater", last_serviced_iso: "2024-01-01" }),
      NOW,
    );
    expect(s.intervalDays).toBe(730);
    expect(s.overdue).toBe(true);
  });
});

describe("serviceBucket — the picked category beats the name", () => {
  it("a 'filter' named 'Eheim bio filter' stays a 30-day filter", () => {
    expect(serviceBucket(mk({ category: "filter", name: "Eheim bio filter" }))).toBe("filter");
  });
  it("a 'media' item uses the 90-day media interval", () => {
    expect(serviceBucket(mk({ category: "media", name: "Sponges" }))).toBe("media");
  });
});

