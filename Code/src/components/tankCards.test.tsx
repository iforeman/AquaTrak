import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { TankCards } from "./OtherTanks";
import type { Tank } from "../lib/types";

describe("TankCards", () => {
  it("renders one card per tank", () => {
    const tanks = [1, 2, 3].map((n) => ({ id: `t${n}`, name: `Tank ${n}`, vol_total_litres: null }) as Tank);
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TankCards tanks={tanks} currentId="t1" />
      </MemoryRouter>,
    );
    expect(html.match(/data-tank-card/g)).toHaveLength(3);
  });
});
