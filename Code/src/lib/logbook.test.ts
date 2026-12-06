import { describe, it, expect } from "vitest";
import type { TankLedgerEvent } from "./types";
import {
  ALL_KINDS,
  LOG_GROUPS,
  filterEvents,
  kindOf,
  qtyOf,
} from "./logbook";

type Evt = Pick<TankLedgerEvent, "event_type" | "subtitle">;
const evt = (event_type: string, subtitle: string | null = null): Evt => ({
  event_type,
  subtitle,
});

describe("ALL_KINDS", () => {
  it("flattens the 23 kinds across the five groups", () => {
    expect(ALL_KINDS).toHaveLength(23);
    expect(ALL_KINDS).toEqual([
      "fish_birth",
      "fish_death",
      "fish_breeding",
      "fish_purchase",
      "fish_sale",
      "fish_care",
      "plant_multiplied",
      "plant_purchase",
      "plant_removal",
      "plant_sale",
      "invert_birth",
      "invert_purchase",
      "invert_death",
      "invert_sale",
      "water_test",
      "expense",
      "income",
      "task",
      "water_change",
      "fert_dose",
      "filter_clean",
      "gravel_clean",
      "note",
    ]);
  });

  it("has no duplicate kinds", () => {
    expect(new Set(ALL_KINDS).size).toBe(ALL_KINDS.length);
  });
});

describe("LOG_GROUPS", () => {
  it("exposes the five display groups in order", () => {
    expect(LOG_GROUPS.map((g) => g.label)).toEqual([
      "Fish",
      "Plants",
      "Invertebrates",
      "Other",
      "Maintenance",
    ]);
  });

  it("lists the maintenance kinds after the rest", () => {
    const maintenance = LOG_GROUPS.find((g) => g.label === "Maintenance");
    expect(maintenance).toBeTruthy();
    expect(maintenance?.kinds.map((k) => k.kind)).toEqual([
      "water_change",
      "fert_dose",
      "filter_clean",
      "gravel_clean",
      "note",
    ]);
  });
});

describe("kindOf", () => {
  it("returns a value already in ALL_KINDS unchanged", () => {
    for (const k of ALL_KINDS) {
      expect(kindOf({ event_type: k, subtitle: null }, false)).toBe(k);
    }
  });

  it("maps stock_added to prefix_purchase for fish and invert", () => {
    expect(kindOf(evt("stock_added"), false)).toBe("fish_purchase");
    expect(kindOf(evt("stock_added"), true)).toBe("invert_purchase");
  });

  it("maps stock_removed sold/rehomed to prefix_sale", () => {
    expect(kindOf(evt("stock_removed", "Rehomed / sold"), false)).toBe(
      "fish_sale",
    );
    expect(kindOf(evt("stock_removed", "Rehomed / sold"), true)).toBe(
      "invert_sale",
    );
  });

  it("maps a deceased stock_removed to prefix_death", () => {
    expect(kindOf(evt("stock_removed", "Deceased - disease"), false)).toBe(
      "fish_death",
    );
  });

  it("returns null when a stock_removed subtitle matches no known removal", () => {
    expect(kindOf(evt("stock_removed", "Moved to another tank"), false)).toBe(
      null,
    );
    expect(kindOf(evt("stock_removed"), false)).toBe(null);
  });

  it("maps care and equipment events to task", () => {
    expect(kindOf(evt("care_done"), false)).toBe("task");
    expect(kindOf(evt("equipment_serviced"), false)).toBe("task");
    expect(kindOf(evt("equipment_removed"), false)).toBe("task");
  });

  it("maps a care_done with a stored log_kind to that maintenance kind", () => {
    expect(
      kindOf({ event_type: "care_done", subtitle: null, payload_json: '{"log_kind":"water_change"}' }, false),
    ).toBe("water_change");
    expect(
      kindOf({ event_type: "care_done", subtitle: null, payload_json: '{"log_kind":"fert_dose"}' }, true),
    ).toBe("fert_dose");
  });

  it("keeps care_done mapping to task when its payload has no log_kind", () => {
    expect(
      kindOf({ event_type: "care_done", subtitle: null, payload_json: '{"qty":1}' }, false),
    ).toBe("task");
    expect(kindOf({ event_type: "care_done", subtitle: null, payload_json: null }, false)).toBe("task");
  });

  it("returns null for unknown event types such as tank_created", () => {
    expect(kindOf(evt("tank_created"), false)).toBe(null);
  });
});

describe("qtyOf", () => {
  it("reads the number before a x", () => {
    expect(qtyOf("Added 3 \u00d7 Neon Tetra")).toBe(3);
    expect(qtyOf("1 \u00d7 Shrimp")).toBe(1);
  });

  it("defaults to 1 when there is no multiplier", () => {
    expect(qtyOf("Water test")).toBe(1);
    expect(qtyOf("Added Neons")).toBe(1);
  });
});

describe("filterEvents", () => {
  it("keeps rows whose kind is shown and drops null / hidden kinds", () => {
    const rows = [
      { id: "a", kind: "fish_birth" as string | null },
      { id: "b", kind: "fish_death" as string | null },
      { id: "c", kind: null },
      { id: "d", kind: "task" as string | null },
    ];
    const shown = new Set(["fish_birth"]);
    expect(filterEvents(rows, shown).map((r) => r.id)).toEqual(["a"]);
  });
});
