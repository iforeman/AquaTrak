import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useUIStore } from "../state/ui";
import { plantCatalog, type Plant } from "../lib/catalog";
import { plantStockRepo } from "../lib/repos/plantStock";
import type { PlantStock } from "../lib/types";
import { plantSlug } from "../lib/aquadex/catalog";
import { PlantImage } from "../components/PlantImage";
import { FluidContainer, PageHeader } from "../components/ui/page";

export default function TankPlants() {
  const { id } = useParams<{ id: string }>();
  const setSelectedTankId = useUIStore((s) => s.setSelectedTankId);

  useEffect(() => {
    if (id) setSelectedTankId(id);
  }, [id, setSelectedTankId]);

  const [stock, setStock] = useState<PlantStock[] | null>(null);
  const [catalog, setCatalog] = useState<Plant[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, plants] = await Promise.all([
          plantStockRepo.listByTank(id ?? ""),
          plantCatalog(),
        ]);
        if (cancelled) return;
        setStock(list);
        setCatalog(plants);
      } catch (e) {
        console.error("Failed to load tank plants:", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const scientificFor = (name: string) =>
    catalog.find((p) => p.name === name)?.scientific ?? "";

  return (
    <FluidContainer>
      <PageHeader
        level={2}
        title="Plants"
        badges={
          stock === null ? null : (
            <span className="neu-chip whitespace-nowrap text-[var(--neu-text-muted)]">
              {stock.length} plant{stock.length === 1 ? "" : "s"}
            </span>
          )
        }
        actions={
          <Link to="/plants" className="neu-btn-primary inline-flex items-center gap-2 text-sm">
            <Plus size={16} aria-hidden />
            Add plants from the Aquadex
          </Link>
        }
      />

      {stock === null ? null : stock.length === 0 ? (
        <p className="text-sm text-[var(--neu-text-muted)]">Nothing planted yet.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {stock.map((row) => {
            const name = row.plant_id;
            const sci = scientificFor(name);
            return (
              <li key={name} className="neu-raised flex items-center gap-3 p-2">
                <PlantImage name={name} className="size-12 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 text-sm">
                  <Link to={`/aquadex/${plantSlug(name)}`} className="font-medium">
                    {name}
                  </Link>
                  <p className="text-[var(--neu-text-muted)]">
                    {row.qty} stems{sci ? <> · <span className="italic">{sci}</span></> : null}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </FluidContainer>
  );
}
