import { useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BackToList } from "./SpecimenList";
import { useIndexView } from "./SpecimenIndex";
import FlipCard from "./FlipCard";
import { SpotlightArticle, jumpLinks, type JumpLink } from "./SpotlightArticle";
import { TankPanel } from "./TankPanel";
import { PlantTankPanel } from "./PlantTankPanel";
import { InvertTankPanel } from "./InvertTankPanel";
import { MySpeciesActions } from "./MySpeciesForm";
import { SpecimenGallery, SpecimenEditButton, editsKey } from "./SpecimenExtras";
import { specimenExtrasRepo } from "../../lib/repos/specimenExtras";
import { applyEdits } from "../../lib/aquadex/specimenEdits";
import { toSpecimen, type Specimen } from "../../lib/aquadex/specimen";
import {
  type IndexEntry,
  type IndexOrigin,
  type AquadexInvert,
  aquadexInverts,
} from "../../lib/aquadex/catalog";
import {
  type FishSpecies,
  type Plant,
  type SpeciesPage,
  fishCatalog,
  plantCatalog,
  speciesPage,
} from "../../lib/catalog";
import { plantEntry } from "../../lib/plantImages";
import { useAquadexStore } from "../../lib/aquadex/store";

export interface SpotlightSource {
  fish?: FishSpecies;
  page?: SpeciesPage;
  plant?: Plant;
  invert?: AquadexInvert;
}

function slugify(name: string): string {
  return String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function loadSpotlightSource(entry: IndexEntry, slug: string): Promise<SpotlightSource> {
  if (entry.origin === "plants" || (entry.origin === "mine" && entry.category === "plant")) {
    const plants = await plantCatalog();
    const plant = plants.find(
      (p) => plantEntry(p.name)?.slug === slug || slugify(p.name) === slug,
    );
    return plant ? { plant } : {};
  }
  if (entry.origin === "aquadex") {
    const invert = aquadexInverts().find((r) => r.slug === slug);
    return invert ? { invert } : {};
  }
  const [fish, page] = await Promise.all([fishCatalog(), speciesPage(slug)]);
  const match = fish.find((f) => f.slug === slug || slugify(f.name) === slug);
  return match ? { fish: match, page } : {};
}

const TANK_JUMP: JumpLink = { id: "sec-tank", label: "In your Tank" };

export function useSpotlight(slug: string) {
  const { rows, isLoading: indexLoading } = useIndexView();
  const entry = rows.find((e) => e.slug === slug) ?? null;

  const { data: source, isLoading: sourceLoading } = useQuery({
    queryKey: ["aquadex-spotlight", slug],
    queryFn: () =>
      entry ? loadSpotlightSource(entry, slug) : Promise.resolve<SpotlightSource>({}),
    enabled: !!entry,
    staleTime: Infinity,
  });

  const editable = !!entry && entry.origin !== "mine";
  const { data: edits } = useQuery({
    queryKey: editsKey(slug),
    queryFn: () => specimenExtrasRepo.getEdits(slug),
    enabled: editable,
  });
  const base: Specimen | null = entry && source ? toSpecimen(entry, source) : null;
  const specimen: Specimen | null = base && editable ? applyEdits(base, edits) : base;
  const page = source?.page;
  const jumps: JumpLink[] = specimen
    ? jumpLinks(specimen, page, [TANK_JUMP])
    : [];

  return {
    entry,
    page,
    base,
    specimen,
    jumps,
    isLoading: indexLoading || sourceLoading,
  };
}

const SPLIT = "grid grid-cols-1 items-start gap-3 @5xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]";

function Skeleton() {
  return (
    <div aria-busy className={SPLIT}>
      <div className="neu-pressed mx-auto w-full max-w-[460px] rounded-2xl p-4">
        <div className="h-8 w-2/3 rounded bg-[var(--neu-surface)]" />
        <div className="mt-3 aspect-[16/10] w-full rounded-xl bg-[var(--neu-surface)]" />
        <div className="mt-3 h-24 w-full rounded bg-[var(--neu-surface)]" />
      </div>
      <div className="neu-pressed h-40 w-full rounded-lg bg-[var(--neu-surface)]" />
    </div>
  );
}

function NotInAquadex() {
  return (
    <p className="neu-raised rounded-lg p-4 text-sm text-[var(--neu-text-muted)]">
      Not in the Aquadex.
    </p>
  );
}

function TankSection({ slug, name, origin, plant, base }: { slug: string; name: string; origin: IndexOrigin; plant: boolean; base: Specimen | null }) {
  return (
    <section aria-labelledby="sec-tank" className="scroll-mt-4">
      <h3 id="sec-tank" className="text-lg font-semibold text-[var(--neu-text)]">
        In your tank
      </h3>
      {origin === "mine" ? <MySpeciesActions name={name} /> : base ? <SpecimenEditButton slug={slug} base={base} /> : null}
      {origin === "plants" || (origin === "mine" && plant) ? (
        <PlantTankPanel name={name} />
      ) : origin === "aquadex" ? (
        <InvertTankPanel name={name} />
      ) : (
        <TankPanel slug={slug} />
      )}
    </section>
  );
}

export function SpecimenSpotlight({ slug }: { slug: string }) {
  const setFlipped = useAquadexStore((s) => s.setFlipped);
  const { entry, page, base, specimen, isLoading } = useSpotlight(slug);

  useEffect(() => {
    setFlipped(false);
    const col = document.getElementById("aquadex-main");
    if (col) col.scrollTop = 0;
  }, [slug, setFlipped]);

  let content: ReactNode;
  if (isLoading) {
    content = <Skeleton />;
  } else if (!entry || !specimen) {
    content = <NotInAquadex />;
  } else {
    content = (
      <div className={SPLIT}>
        <div className="flex min-w-0 justify-center">
          <FlipCard specimen={specimen} />
        </div>
        <div className="min-w-0 space-y-3">
          <SpecimenGallery specimen={specimen} />
          <SpotlightArticle specimen={specimen} guide={page}>
            <TankSection slug={slug} name={entry.commonName} origin={entry.origin} plant={entry.category === "plant"} base={base} />
          </SpotlightArticle>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <BackToList />
      </div>
      {content}
    </div>
  );
}

export default SpecimenSpotlight;
