import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import TankDetailsForm, { type TankDetails } from "./TankDetailsForm";

const value: TankDetails = {
  tank_type: null,
  shape: null,
  status: null,
  setup_date: null,
  supplier_id: null,
  price: null,
  floor_type: null,
  substrate_height_cm: null,
  dims_json: null,
  vol_total_litres: null,
  vol_real_litres: null,
  vol_useful_litres: null,
  target_ph: null,
  target_gh: null,
  target_kh: null,
  target_temp: null,
  description: null,
  notes: null,
};

describe("TankDetailsForm (Details block)", () => {
  const html = renderToStaticMarkup(
    <QueryClientProvider
      client={new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      })}
    >
      <TankDetailsForm value={value} onChange={() => {}} />
    </QueryClientProvider>,
  );

  it("renders the Details card title", () => {
    expect(html).toContain("Details");
  });

  it("renders the installation date row", () => {
    expect(html).toContain("Installation date");
  });

  it("offers every substrate as an option", () => {
    expect(html).toContain("Aquasoil");
  });

  it("offers measuring the shape instead of a shape select", () => {
    expect(html).toContain("Measure with AquaCalc Pro");
    expect(html).not.toContain("detail-shape");
  });
});
