import { baseBioload, currentBioload, stockStatus, DIVISORS } from "./bioload";
import { Stock } from "./types";
import { fishCatalog, type FishSpecies } from "./catalog";
import { findTank } from "./tankKits";
import { resolveFiltrationMultiplier } from "./filtration";
import { tanksRepo } from "./repos/tanks";
import { stockRepo } from "./repos/stock";

export interface TankLoadItem {
  bioPoints: number | null;
  qty: number;
  juvenile: boolean;
}

export interface TankStockItem {
  fish: {
    id: string;
    name: string;
    bioPoints: number;
    category: string;
    juvenileBioPoints?: number;
  };
  stock: Stock;
  isJuvenile: boolean;
}

export interface TankLoadInput {
  litres: number;
  plants: string;
  filtrationMultiplier: number;
  items: TankLoadItem[];
}

export interface TankLoadResult {
  base: number;
  max: number;
  current: number;
  ratio: number;
  status: ReturnType<typeof stockStatus>;
  unknownCount?: number;
}

export function tankLoad(input: TankLoadInput): TankLoadResult {
  const { litres, plants, filtrationMultiplier, items } = input;

  const plantLevel: keyof typeof DIVISORS = Object.prototype.hasOwnProperty.call(DIVISORS, plants)
    ? (plants as keyof typeof DIVISORS)
    : "none";

  const base = baseBioload(litres, plantLevel);
  const max = base * filtrationMultiplier;
  const known = items.filter((i) => i.bioPoints != null) as (TankLoadItem & { bioPoints: number })[];
  const unknownCount = items.length - known.length;
  const current = currentBioload(known);
  const ratio = max > 0 ? current / max : 0;
  const status = stockStatus(ratio);

  return { base, max, current, ratio, status, unknownCount };
}

export type LoadedTank = TankLoadResult & {
  items: TankStockItem[];
  litres: number;
  plants: string;
  filtrationMultiplier: number;
  stock: { species: string; qty: number; juvenile: boolean; fish: FishSpecies }[];
};

export async function loadTankLoad(tankId: string): Promise<LoadedTank> {
  const tank = await tanksRepo.get(tankId);
  if (!tank) {
    return { base: 0, max: 0, current: 0, ratio: 0, status: stockStatus(0), items: [],
      litres: 0, plants: "none", filtrationMultiplier: 1, stock: [] };
  }

  const kit = await findTank(tank.tank_kit_id);
  const litres = kit?.litres ?? tank.vol_total_litres ?? 0;

  const config = await tanksRepo.getFiltration(tank.id);
  const filtrationMultiplier = resolveFiltrationMultiplier(litres, config);

  const stock = await stockRepo.listByTank(tankId);
  const catalog = await fishCatalog();

  const bioItems: TankLoadItem[] = [];
  const items: TankStockItem[] = [];
  const simStock: LoadedTank["stock"] = [];

  for (const row of stock) {
    const species =
      catalog.find((f) => f.species === row.fish_id) ??
      catalog.find((f) => f.slug === row.fish_id) ??
      catalog.find((f) => f.name === row.fish_id);
    if (!species) continue;

    const juvenile = row.is_juvenile === 1;
    bioItems.push({ bioPoints: species.bioPoints ?? null, qty: row.qty, juvenile });
    items.push({
      fish: {
        id: row.fish_id,
        name: species.name,
        bioPoints: species.bioPoints ?? 0,
        category: species.group,
      },
      stock: row,
      isJuvenile: juvenile,
    });
    simStock.push({ species: species.name, qty: row.qty, juvenile, fish: species });
  }

  return {
    ...tankLoad({ litres, plants: tank.plants, filtrationMultiplier, items: bioItems }),
    items,
    litres,
    plants: tank.plants,
    filtrationMultiplier,
    stock: simStock,
  };
}
