import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useIndexView } from "./SpecimenIndex";
import type { IndexEntry, Category } from "../../lib/aquadex/catalog";
import type { NavFilter } from "../../lib/aquadex/indexFilter";
import { useAquadexStore } from "../../lib/aquadex/store";
import { PlantImage } from "../PlantImage";
import { SpeciesImage } from "../SpeciesImage";

const PAGE = 300;

const TITLE: Record<NavFilter, string> = {
  all: "All specimens",
  fish: "Fish",
  plant: "Plants",
  invertebrate: "Invertebrates",
};

const GROUP_ORDER: Category[] = ["fish", "plant", "invertebrate"];

export function IndexRow({
  e,
  notChecked,
}: {
  e: IndexEntry;
  notChecked?: Map<string, string[]> | null;
}) {
  const missing = notChecked?.get(e.slug);
  const notCheckedLabel =
    missing && missing.length ? `${missing.join(", ")} not known · not checked` : null;
  return (
    <li>
      <Link
        to={`/aquadex/${e.slug}`}
        className="flex items-center gap-3 rounded-lg px-2 py-1 hover:neu-pressed"
      >
        <div className="size-8 shrink-0 overflow-hidden rounded-md">
          {e.category === "plant" ? (
            <PlantImage name={e.commonName} className="h-full w-full object-cover" />
          ) : (
            <SpeciesImage slug={e.slug} size="thumb" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm text-[var(--neu-text)]" title={e.commonName}>{e.commonName}</p>
          <p className="truncate text-xs italic text-[var(--neu-text-muted)]" title={e.scientificName}>
            {e.scientificName}
          </p>
        </div>
      </Link>
      {notCheckedLabel ? (
        <p className="px-2 pt-0.5 text-xs text-[var(--neu-text-muted)]">{notCheckedLabel}</p>
      ) : null}
    </li>
  );
}

export function SpecimenList() {
  const { list, isLoading, notChecked } = useIndexView();
  const filter = useAquadexStore((s) => s.filter);
  const nameQuery = useAquadexStore((s) => s.nameQuery);
  const sciQuery = useAquadexStore((s) => s.sciQuery);
  const facets = useAquadexStore((s) => s.facets);

  const [visible, setVisible] = useState(PAGE);
  useEffect(() => {
    setVisible(PAGE);
  }, [filter, nameQuery, sciQuery, facets]);

  const groups: { title: string; entries: IndexEntry[] }[] =
    filter === "all"
      ? GROUP_ORDER.map((cat) => ({
          title: TITLE[cat],
          entries: list.filter((e) => e.category === cat),
        }))
      : [{ title: TITLE[filter], entries: list }];

  let drawn = 0;
  const shown = groups.map((g) => {
    const left = visible - drawn;
    const rows = left > 0 ? g.entries.slice(0, left) : [];
    drawn += g.entries.length;
    return { title: g.title, count: g.entries.length, rows };
  });
  const remaining = list.length - visible;

  if (isLoading) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="sr-only">{TITLE[filter]}</h2>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-2 gap-y-1">
          {Array.from({ length: 12 }).map((_, i) => (
            <li
              key={i}
              aria-hidden
              className="neu-pressed flex items-center gap-3 rounded-lg px-2 py-1"
            >
              <div className="size-8 shrink-0 rounded-md bg-[var(--neu-surface)]" />
              <div className="min-w-0 flex-1">
                <div className="h-3 rounded bg-[var(--neu-surface)]" />
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="sr-only">{TITLE[filter]}</h2>

      {list.length === 0 ? (
        <p className="neu-raised rounded-lg p-4 text-sm text-[var(--neu-text-muted)]">
          No specimens match — loosen a search or a filter in the Specimen Index.
        </p>
      ) : (
        <>
          {shown.map(
            (g) =>
              g.rows.length === 0 ? null : (
                <div key={g.title} className="flex flex-col gap-1">
                  <h2 className="text-xs uppercase tracking-wider text-[var(--neu-text-muted)]">
                    {`${g.title} · ${g.count}`}
                  </h2>
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-2 gap-y-1">
                    {g.rows.map((e) => (
                      <IndexRow key={`${e.slug}-${e.commonName}`} e={e} notChecked={notChecked} />
                    ))}
                  </ul>
                </div>
              ),
          )}

          {remaining > 0 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE)}
                className="neu-btn rounded-lg text-xs"
              >
                {`Show more (${remaining} left)`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function BackToList() {
  const { list } = useIndexView();
  const filter = useAquadexStore((s) => s.filter);
  return (
    <Link to="/aquadex" className="neu-btn rounded-lg text-xs">
      {`‹ Back to ${TITLE[filter]} (${list.length})`}
    </Link>
  );
}

export function useListFollowsSearch() {
  const filter = useAquadexStore((s) => s.filter);
  const nameQuery = useAquadexStore((s) => s.nameQuery);
  const sciQuery = useAquadexStore((s) => s.sciQuery);
  const facets = useAquadexStore((s) => s.facets);
  const navigate = useNavigate();
  const location = useLocation();
  const key = JSON.stringify([filter, nameQuery, sciQuery, facets]);
  const seen = useRef(key);

  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (location.pathname.startsWith("/aquadex/")) navigate("/aquadex");
  }, [filter, nameQuery, sciQuery, facets]);
}

export default SpecimenList;
