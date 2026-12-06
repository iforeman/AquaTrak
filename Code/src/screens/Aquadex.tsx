import { useEffect, useState } from "react";
import { useParams, useLocation } from "react-router-dom";
import { Plus } from "lucide-react";
import { SpecimenIndex, useIndexView, entryCount } from "../components/aquadex/SpecimenIndex";
import { FacetFilters, FitsMyWater } from "../components/aquadex/FacetFilters";
import { SpecimenSpotlight, useSpotlight } from "../components/aquadex/SpecimenSpotlight";
import { SpecimenList, useListFollowsSearch } from "../components/aquadex/SpecimenList";
import { CodexPage } from "../components/aquadex/CodexPage";
import { useAquadexStore } from "../lib/aquadex/store";
import { kingdomParam } from "../lib/aquadex/indexFilter";
import { MySpeciesDialog } from "../components/aquadex/MySpeciesForm";
import { AquadexTransfer } from "../components/aquadex/AquadexTransfer";
import type { NavFilter } from "../lib/aquadex/indexFilter";
import { InfoTip } from "../components/ui/infoTip";
import { FluidContainer, PageHeader } from "../components/ui/page";
import { KINGDOM_TIPS as KINGDOM_TIPS_BY_KEY, ADD_TO_AQUADEX_TIP } from "../lib/aquadex/aquadexTips";
import { GuideButton } from '../components/guides/GuideButton';

const KINGDOM_TIPS = KINGDOM_TIPS_BY_KEY as Record<NavFilter, string>;

const KINGDOM_TABS: { label: string; value: NavFilter }[] = [
  { label: "All specimens", value: "all" },
  { label: "Fish", value: "fish" },
  { label: "Plants", value: "plant" },
  { label: "Invertebrates", value: "invertebrate" },
];

const Aquadex = () => {
  const { slug } = useParams();
  useListFollowsSearch();
  const filter = useAquadexStore((s) => s.filter);
  const setFilter = useAquadexStore((s) => s.setFilter);
  const [adding, setAdding] = useState(false);
  const { list } = useIndexView();

  const { search } = useLocation();
  useEffect(() => {
    const k = kingdomParam(search);
    if (k) setFilter(k);
  }, [search, setFilter]);

  const { entry, specimen, jumps } = useSpotlight(slug ?? "");

  const record =
    entry ? (
      <button
        type="button"
        onClick={() =>
          document
            .getElementById("sec-tank")
            ?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
        className="neu-btn text-sm"
      >
        Add to tank
      </button>
    ) : null;

  return (
    <FluidContainer className="@container">
      <PageHeader
        title="Aquadex"
        badges={
          <>
            <span className="neu-chip text-xs tabular-nums whitespace-nowrap">{entryCount(list.length)}</span>
            <nav
              aria-label="Breadcrumb"
              className="hidden max-w-40 truncate text-xs text-[var(--neu-text-muted)] min-[1800px]:block"
              title={slug ? `Specimen spotlight › ${slug}` : "Specimen index"}
            >
              {slug ? `Specimen spotlight › ${slug}` : "Specimen index"}
            </nav>
          </>
        }
        toolbar={
          <div role="tablist" aria-label="Kingdom" className="flex flex-wrap items-center gap-1 xl:shrink-0 xl:flex-nowrap">
            {KINGDOM_TABS.map((t) => {
              const on = filter === t.value;
              return (
                <span key={t.value} className="inline-flex items-center whitespace-nowrap">
                  <button
                    key={t.value}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setFilter(t.value)}
                    className={`neu-chip text-sm ${
                      on
                        ? "text-[var(--neu-accent-ink)]"
                        : "text-[var(--neu-text-muted)]"
                    }`}
                  >
                    {t.label}
                  </button>
                  <InfoTip label={`About ${t.label}:`} text={KINGDOM_TIPS[t.value]} />
                </span>
              );
            })}
          </div>
        }
        actions={
          <>
            <AquadexTransfer />
            <span className="inline-flex items-center">
              <button type="button" onClick={() => setAdding(true)} className="neu-btn-primary gap-1 text-sm whitespace-nowrap">
                <Plus size={16} aria-hidden />Add to Aquadex
              </button>
              <InfoTip label="About Add to Aquadex:" text={ADD_TO_AQUADEX_TIP} />
            </span>
          </>
        }
      />
      <MySpeciesDialog open={adding} onOpenChange={setAdding} />

      <aside aria-label="Specimen index" className="neu-raised min-w-0 p-2">
        <SpecimenIndex countInHeader>
          <FacetFilters fits={<FitsMyWater />} />
        </SpecimenIndex>
      </aside>

      <div className="grid gap-3 @5xl:grid-cols-[minmax(0,1fr)_17rem]">
        <section id="aquadex-main" aria-label="Aquadex main" className="min-w-0">
          {slug ? <SpecimenSpotlight slug={slug} /> : <SpecimenList />}
        </section>

        <aside
          aria-label="Codex page"
          className="neu-raised p-4 min-w-0 @5xl:sticky @5xl:top-0 @5xl:self-start @5xl:max-h-[calc(100dvh-8rem)] @5xl:overflow-y-auto"
        >
          <div className="mb-3"><GuideButton guide="fish-types" /></div>
          <CodexPage specimen={specimen} jumps={jumps} record={record} />
        </aside>
      </div>
    </FluidContainer>
  );
};

export default Aquadex;
