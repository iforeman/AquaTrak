import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { tanksRepo } from "../lib/repos/tanks";
import { stockRepo } from "../lib/repos/stock";
import { plantStockRepo } from "../lib/repos/plantStock";
import { readingsRepo } from "../lib/repos/readings";
import { equipmentRepo } from "../lib/repos/equipment";
import { budgetRepo } from "../lib/repos/budget";
import { fertiliserRepo } from "../lib/repos/fertiliser";
import { settingsRepo } from "../lib/repos/settings";
import { fishCatalog } from "../lib/catalog";
import { byCategory } from "../lib/budget";
import { formatDate, loadKwhPrice, localIsoDate } from "../lib/money";
import { boxCm, parseStoredDims } from "../lib/aquacalcTank";
import type { Shape } from "../vendor/aquacalc-pro";
import { buildReport, type ReportSection } from "../lib/report";

export interface TankReportData {
  name: string;
  sections: ReportSection[];
  logo: string;
  footer: string;
}

export async function loadTankReport(id: string): Promise<TankReportData | null> {
  const tank = await tanksRepo.get(id);
  if (!tank) return null;
  const [stock, plants, readings, equipment, rows, plans, recipes, species, kwhPrice, logo, footer, costs, fert] =
    await Promise.all([
      stockRepo.listByTank(id),
      plantStockRepo.listByTank(id),
      readingsRepo.listByTank(id),
      equipmentRepo.listByTank(id),
      budgetRepo.allRows(),
      fertiliserRepo.listPlans(id),
      fertiliserRepo.listRecipes(),
      fishCatalog(),
      loadKwhPrice(),
      settingsRepo.get("report_logo", ""),
      settingsRepo.get("report_footer", ""),
      settingsRepo.get("report_include_costs", "1"),
      settingsRepo.get("report_include_fert", "1"),
    ]);

  const b = boxCm((tank.shape ?? "Rectangle") as Shape, parseStoredDims(tank.dims_json));
  const dims = b.width_cm && b.depth_cm && b.height_cm ? `${b.width_cm} × ${b.depth_cm} × ${b.height_cm} cm` : undefined;
  const sections = buildReport(
    {
      tank: {
        name: tank.name,
        type: tank.tank_type ?? undefined,
        setupDate: tank.setup_date ?? undefined,
        litres: tank.vol_total_litres ?? undefined,
        dims,
        notes: tank.notes ?? undefined,
      },
      fish: stock.map((s) => {
        const sp = species.find((f) => f.name === s.fish_id);
        return {
          name: s.fish_id,
          qty: s.qty,
          male: s.male_qty ?? undefined,
          female: s.female_qty ?? undefined,
          phMin: sp?.phMin ?? undefined,
          phMax: sp?.phMax ?? undefined,
          tempMinC: sp?.tempMinC ?? undefined,
          tempMaxC: sp?.tempMaxC ?? undefined,
        };
      }),
      plants: plants.map((p) => ({ name: p.plant_id, qty: p.qty })),
      latest: readings[0] ?? null,
      equipment: equipment.map((e) => ({
        name: e.name,
        watts: e.watts ?? undefined,
        hours: e.hours_per_day ?? undefined,
        qty: e.qty,
      })),
      kwhPrice,
      spend: byCategory(rows.filter((r) => r.tankId === id)).map((c) => ({ label: c.name, total: c.total })),
      plans: plans.map((p) => ({
        recipe: recipes.find((r) => r.id === p.recipe_id)?.name ?? `Recipe ${p.recipe_id}`,
        every: p.dose_every_days,
      })),
    },
    { includeCosts: costs !== "0", includeFertiliser: fert !== "0" },
  );
  return { name: tank.name, sections, logo, footer };
}

export function TankReportView({ data, today }: { data: TankReportData; today: string }) {
  return (
    <article className="report flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-4">
        {data.logo && <img src={data.logo} alt="" className="h-14 w-auto" />}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-[var(--neu-text)]">Aquarium report — {data.name}</h1>
          <p className="text-sm text-[var(--neu-text-muted)]">Printed on {formatDate(today)}</p>
        </div>
        <button type="button" data-print-hide className="neu-btn px-4 py-2" onClick={() => window.print()}>
          Print or save PDF
        </button>
      </header>
      {data.sections.map((s) => (
        <section key={s.title} className="neu-raised report-section rounded-2xl p-4">
          <h2 className="mb-2 font-semibold text-[var(--neu-text)]">{s.title}</h2>
          {s.rows.length > 0 && (
            <table className="w-full text-sm">
              <tbody>
                {s.rows.map(([k, v], i) => (
                  <tr key={i}>
                    <th scope="row" className="w-1/3 py-1 pr-3 text-left font-normal text-[var(--neu-text-muted)]">{k}</th>
                    <td className="py-1 text-[var(--neu-text)]">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {s.notes && (
            <ul className="mt-2 list-disc pl-5 text-sm text-[var(--neu-text)]">
              {s.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          )}
        </section>
      ))}
      {data.footer && <footer className="text-sm text-[var(--neu-text-muted)]">{data.footer}</footer>}
    </article>
  );
}

export default function TankReport() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<TankReportData | null | undefined>(undefined);
  useEffect(() => {
    if (!id) return;
    let live = true;
    setData(undefined);
    loadTankReport(id).then((d) => live && setData(d), () => live && setData(null));
    return () => { live = false; };
  }, [id]);
  if (data === undefined) return <p className="text-[var(--neu-text-muted)]">Loading report…</p>;
  if (data === null) return <p className="text-[var(--neu-text-muted)]">Aquarium not found.</p>;
  return <TankReportView data={data} today={localIsoDate()} />;
}
