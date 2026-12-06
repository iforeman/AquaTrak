import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import WaterTest, { EVENT_TAGS, liveStatus, localDateTime, visibleFields } from "./WaterTest";
import { WaterProfileEditor } from "../components/water/WaterProfileEditor";
import { WATER_TEST_FIELDS } from "../components/water/WaterTestTable";
import { DEFAULT_PROFILE, paramsOfTier } from "../lib/waterProfile";
import { makeTestDb } from "../lib/testdb";
import { setDbForTests, getDb, __resetDb } from "../lib/db";
import { readingsRepo, readingTags, type ReadingForm } from "../lib/repos/readings";
import { ledgerRepo } from "../lib/repos/ledger";
import waterTestSrc from "./WaterTest.tsx?raw";
import editTankSrc from "./EditTank.tsx?raw";
import addTankSrc from "../components/AddTankDialog.tsx?raw";

const C = { temp: "C", hardness: "dH" } as const;
const blank = Object.fromEntries(WATER_TEST_FIELDS.map((f) => [f, ""])) as ReadingForm;

function render(profile = DEFAULT_PROFILE, readings: unknown[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["water-profile", "t1"], profile);
  client.setQueryData(["readings", "t1"], readings);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/t1"]}>
        <Routes>
          <Route path="/:id" element={<WaterTest />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("which inputs show", () => {
  it("Regular tests by default, plus the Ad-Hoc ones added to this log, in table order", () => {
    const regular = paramsOfTier(DEFAULT_PROFILE, "regular");
    const v = visibleFields(WATER_TEST_FIELDS, regular, ["iron", "gh", "ph"]);
    expect(v.main).toEqual(["ammonia", "nitrite", "nitrate", "ph", "temperature", "kh", "tds", "co2", "phosphate"]);
    expect(v.extra).toEqual(["gh", "iron"]);
  });

  it("renders only the Regular inputs and a + button for each Ad-Hoc test", () => {
    const html = render();
    for (const f of ["co2", "ph", "nitrate", "phosphate", "kh", "ammonia", "nitrite", "temperature", "tds"]) {
      expect(html).toContain(`id="${f}"`);
    }
    for (const f of ["gh", "iron", "conductivity", "calcium", "iodine"]) expect(html).not.toContain(`id="${f}"`);
    const add = html.slice(html.indexOf('aria-label="Add Ad-Hoc Test"'));
    for (const n of ["GH", "Iron", "Conductivity", "Calcium", "Magnesium", "Copper", "Chlorine", "Oxygen", "Salinity", "Iodine"]) {
      expect(add).toContain(`+ ${n}</button>`);
    }
  });

  it("follows the tank's own profile: Hidden tests are not offered at all", () => {
    const html = render({ ...DEFAULT_PROFILE, ph: { ...DEFAULT_PROFILE.ph, tier: "hidden" }, iron: { ...DEFAULT_PROFILE.iron, tier: "hidden" } });
    expect(html).not.toContain('id="ph"');
    expect(html).not.toContain("+ Iron");
  });

  it("an added Ad-Hoc test has an × to remove it, and adding never changes the profile", () => {
    expect(waterTestSrc).toContain("onRemove={removeTest}");
    expect(waterTestSrc).toContain("const addTest = (f: WaterTestField) => setAdded(");
    const add = waterTestSrc.slice(waterTestSrc.indexOf("const addTest"), waterTestSrc.indexOf("const removeTest"));
    expect(add).not.toContain("save(");
  });
});

describe("hints and live checks", () => {
  it("shows Target and Last beside each input, in the user's units", () => {
    const html = render(DEFAULT_PROFILE, [{ id: 1, date_iso: "2026-11-10", nitrate: 20.7 }]);
    expect(html).toContain("Target: 10–25 ppm · Last: 20.7 ppm");
    expect(html).toContain("Target: 22–25 °C");
  });

  it("liveStatus: in range, Low or High against the tank's target (typed in display units)", () => {
    expect(liveStatus("nitrate", "20.7", DEFAULT_PROFILE, C)).toBe("ok");
    expect(liveStatus("nitrate", "207", DEFAULT_PROFILE, C)).toBe("high");
    expect(liveStatus("ph", "6.0", DEFAULT_PROFILE, C)).toBe("low");
    expect(liveStatus("temperature", "77", DEFAULT_PROFILE, { temp: "F", hardness: "dH" })).toBe("ok");
    expect(liveStatus("nitrate", "", DEFAULT_PROFILE, C)).toBeNull();
    expect(liveStatus("calcium", "40", DEFAULT_PROFILE, C)).toBeNull();
    expect(waterTestSrc).toContain("✓ In range");
    expect(waterTestSrc).toContain("st === 'low' ? 'Low' : 'High'");
  });
});

describe("date, notes and event tags", () => {
  it("has the date and time at the top (now by default) and the four event chips", () => {
    expect(localDateTime(new Date(2026, 10, 18, 9, 5))).toBe("2026-11-18T09:05");
    const html = render();
    expect(html.indexOf('aria-label="Date and time"')).toBeLessThan(html.indexOf('id="co2"'));
    expect(EVENT_TAGS).toEqual(["Water Change", "Fertilizer Dosed", "Filter Cleaned", "CO₂ Adjusted"]);
    for (const t of EVENT_TAGS) expect(html).toContain(`>${t}</button>`);
    expect(html).toContain('aria-label="Notes"');
  });
});

describe("saving (integration)", () => {
  beforeAll(async () => {
    setDbForTests(makeTestDb());
    const db = await getDb();
    await db.execute("INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, ledger_enabled, created_at, updated_at) VALUES ('t1','T','k','',0,0,1,'x','x')", []);
  });
  afterAll(() => __resetDb());

  it("saves a partial test: skipped fields stay null (never 0), with the picked day, time, notes and tags", async () => {
    const r = await readingsRepo.createFromForm("t1", { ...blank, nitrate: "20.7", ph: "6.5" }, {
      testedAt: "2026-11-15T19:30",
      notes: "  quick mid-week check ",
      tags: ["Water Change", "CO₂ Adjusted"],
    });
    expect(r.nitrate).toBe(20.7);
    expect(r.ph).toBe(6.5);
    expect(r.ammonia).toBeNull();
    expect(r.co2).toBeNull();
    expect(r.date_iso).toBe("2026-11-15");
    expect(r.tested_at).toBe("2026-11-15T19:30");
    expect(r.notes).toBe("quick mid-week check");
    expect(readingTags(r)).toEqual(["Water Change", "CO₂ Adjusted"]);
    const [ev] = await ledgerRepo.listByTank("t1");
    expect(ev!.note).toBe("Water Change, CO₂ Adjusted — quick mid-week check");
  });

  it("without extras it is today's test with no notes or tags", async () => {
    const r = await readingsRepo.createFromForm("t1", { ...blank, kh: "3" });
    expect(r.tested_at).toBeNull();
    expect(r.notes).toBeNull();
    expect(readingTags(r)).toEqual([]);
  });

  it("readingTags ignores junk", () => {
    expect(readingTags({ tags: "nope" })).toEqual([]);
    expect(readingTags({ tags: null })).toEqual([]);
  });
});

describe("aquarium creation and Edit Tank", () => {
  it("both show the water profile editor", () => {
    expect(addTankSrc).toContain("<WaterProfileEditor tankId={newTankId} />");
    expect(editTankSrc).toContain("<WaterProfileEditor tankId={tank.id} />");
  });

  it("the editor lists every test under Regular, Ad-Hoc and Hidden with a type switch and target boxes", () => {
    const client = new QueryClient();
    client.setQueryData(["water-profile", "t9"], DEFAULT_PROFILE);
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <WaterProfileEditor tankId="t9" />
      </QueryClientProvider>,
    );
    expect(html).toContain("Regular tests <span");
    expect(html).toMatch(/Regular tests <span[^>]*>\(9\)/);
    expect(html).toMatch(/Ad-Hoc tests <span[^>]*>\(10\)/);
    expect(html).toMatch(/Hidden <span[^>]*>\(0\)/);
    expect(html.match(/test type"/g)).toHaveLength(19);
    expect(html).toMatch(/aria-label="Nitrate target min"[^>]*value="10"/);
    expect(html).toMatch(/aria-label="Nitrate target max"[^>]*value="25"/);
    for (const t of ["Regular", "Ad-Hoc", "Hidden"]) expect(html).toContain(`>${t}</option>`);
    expect(html).toContain("Reset to high-tech planted defaults");
  });
});
