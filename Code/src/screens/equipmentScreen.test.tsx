import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { Equipment } from "./Equipment";

import src from "./Equipment.tsx?raw";

function render(url: string, el: React.ReactElement, path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path={path} element={el} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Equipment screen (modification 07)", () => {
  it("mounts in every scope", () => {
    expect(render("/tank/t1/equipment", <Equipment />, "/tank/:id/equipment").length).toBeGreaterThan(0);
    expect(render("/equipment", <Equipment scope="all" />, "/equipment").length).toBeGreaterThan(0);
    expect(render("/tank/t1/storeroom", <Equipment scope="storeroom" />, "/tank/:id/storeroom").length).toBeGreaterThan(0);
    expect(render("/x", <Equipment scope="pantry" />, "/x").length).toBeGreaterThan(0);
  });

  it("uses the catalogue, sub-tabs, type fields, trackers and places", () => {
    expect(src).toContain("EQUIPMENT_TYPES.map(");
    expect(src).toContain("<FilterMenu"); // 37-dense-01: the type filter replaced the sub-tabs
    expect(src).toContain("<EquipmentSpecFields");
    expect(src).toContain("<EquipmentTrackerEditor");
    expect(src).toContain("<EquipmentTrackerList");
    expect(src).toContain("<PlaceSelect");
    expect(src).toContain("equipmentRepo.markTrackerDone(");
    expect(src).toContain("equipmentRepo.listPantry()");
    expect(src).toContain("equipmentRepo.listAll()");
  });

  it("is advanced only: no collapsed sections, no simple mode, no old LocationSelect", () => {
    expect(src).not.toContain("<details");
    expect(src).not.toMatch(/simple/i);
    expect(src).not.toContain("LocationSelect");
    expect(src).not.toContain("dueStatus");
  });
});
