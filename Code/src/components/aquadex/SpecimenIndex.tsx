import { type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import { aquadexIndex } from "../../lib/aquadex/catalog";
import { filterIndex, NO_FACETS, fitsWater } from "../../lib/aquadex/indexFilter";
import { useAquadexStore } from "../../lib/aquadex/store";
import { readingsRepo } from "../../lib/repos/readings";

export function useIndexView() {
  const filter = useAquadexStore((s) => s.filter);
  const nameQuery = useAquadexStore((s) => s.nameQuery);
  const sciQuery = useAquadexStore((s) => s.sciQuery);
  const facets = useAquadexStore((s) => s.facets);
  const fitsTankId = useAquadexStore((s) => s.fitsTankId);

  const { data, isLoading } = useQuery({
    queryKey: ["aquadex-index"],
    queryFn: aquadexIndex,
    staleTime: Infinity,
  });

  const rows = data ?? [];

  const {
    data: readings,
  } = useQuery({
    queryKey: ["aquadex-fits", fitsTankId],
    queryFn: () => readingsRepo.listByTank(fitsTankId ?? ""),
    enabled: !!fitsTankId,
  });

  const reading = fitsTankId ? readings?.[0] ?? null : null;
  const waterFit = reading
    ? fitsWater(rows, { ph: reading.ph, temperature: reading.temperature })
    : null;
  const fits = waterFit ? waterFit.fits : null;

  const list = filterIndex(rows, { filter, nameQuery, sciQuery, facets, fits });
  const base = filterIndex(rows, { filter, nameQuery, sciQuery, facets: NO_FACETS, fits });

  return {
    rows,
    list,
    base,
    isLoading,
    notChecked: waterFit ? waterFit.notChecked : null,
  };
}

export const entryCount = (n: number) => (n === 1 ? "1 entry" : `${n} entries`);

interface FieldSearchProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  italic?: boolean;
}

export function FieldSearch({ id, label, value, onChange, placeholder, italic }: FieldSearchProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="neu-inset flex h-9 items-center gap-2">
        <Search aria-hidden className="size-4 shrink-0 text-[var(--neu-text-muted)]" />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={`min-w-0 flex-1 bg-transparent text-sm text-[var(--neu-text)] outline-none ${italic ? "italic" : ""}`}
        />
        {value && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => onChange("")}
            className="shrink-0 text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function SpecimenIndex({ children, countInHeader }: { children?: ReactNode; countInHeader?: boolean }) {
  const { slug } = useParams();
  const nameQuery = useAquadexStore((s) => s.nameQuery);
  const sciQuery = useAquadexStore((s) => s.sciQuery);
  const setNameQuery = useAquadexStore((s) => s.setNameQuery);
  const setSciQuery = useAquadexStore((s) => s.setSciQuery);
  const { list } = useIndexView();

  return (
    <nav aria-label="Specimen index" className="flex flex-wrap items-center gap-2">
      <h2 className="sr-only">Specimen Index</h2>
      <div
        role="search"
        aria-label="Search the specimen index"
        className="grid w-full grid-cols-1 gap-2 md:w-[19rem] md:grid-cols-2 min-[1440px]:w-[22rem] 2xl:w-[30rem]"
      >
        <FieldSearch
          id="common-name"
          label="Common name"
          value={nameQuery}
          onChange={setNameQuery}
          placeholder="Common name"
        />
        <FieldSearch
          id="scientific-name"
          label="Scientific name"
          value={sciQuery}
          onChange={setSciQuery}
          placeholder="Scientific name"
          italic
        />
      </div>
      {countInHeader ? null : (
        <span className="text-xs tabular-nums text-[var(--neu-text-muted)]">{entryCount(list.length)}</span>
      )}
      {slug ? (
        <Link to="/aquadex" className="neu-btn h-9 shrink-0 xl:hidden rounded-lg py-0 text-xs whitespace-nowrap">
          show the list ({list.length})
        </Link>
      ) : null}
      {children}
    </nav>
  );
}

export default SpecimenIndex;
