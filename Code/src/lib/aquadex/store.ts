import { create } from "zustand";
import {
  NavFilter,
  Facets,
  FacetKey,
  NO_FACETS,
} from "./indexFilter";

function defaultFacets(): Facets {
  return {
    categories: [],
    waterTypes: [],
    ease: [],
    temperament: [],
    phRange: [NO_FACETS.phRange[0], NO_FACETS.phRange[1]],
    tempRange: [NO_FACETS.tempRange[0], NO_FACETS.tempRange[1]],
  };
}

interface AquadexState {
  filter: NavFilter;
  nameQuery: string;
  sciQuery: string;
  facets: Facets;
  fitsTankId: string | null;
  flipped: boolean;
  showFilters: boolean;
  setFilter: (filter: NavFilter) => void;
  setNameQuery: (nameQuery: string) => void;
  setSciQuery: (sciQuery: string) => void;
  toggleFacet: (key: FacetKey, value: string) => void;
  setRange: (key: "phRange" | "tempRange", range: [number, number]) => void;
  resetFacets: () => void;
  setFitsTankId: (fitsTankId: string | null) => void;
  setFlipped: (flipped: boolean) => void;
  setShowFilters: (showFilters: boolean) => void;
}

export const useAquadexStore = create<AquadexState>((set) => ({
  filter: "all",
  nameQuery: "",
  sciQuery: "",
  facets: defaultFacets(),
  fitsTankId: null,
  flipped: false,
  showFilters: true,
  setFilter: (filter) => set({ filter }),
  setNameQuery: (nameQuery) => set({ nameQuery }),
  setSciQuery: (sciQuery) => set({ sciQuery }),
  toggleFacet: (key, value) =>
    set((state) => {
      const current = state.facets[key] as unknown as string[];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { facets: { ...state.facets, [key]: next } as Facets };
    }),
  setRange: (key, range) =>
    set((state) => ({ facets: { ...state.facets, [key]: range } })),
  resetFacets: () => set({ facets: defaultFacets(), fitsTankId: null }),
  setFitsTankId: (fitsTankId) => set({ fitsTankId }),
  setFlipped: (flipped) => set({ flipped }),
  setShowFilters: (showFilters) => set({ showFilters }),
}));
