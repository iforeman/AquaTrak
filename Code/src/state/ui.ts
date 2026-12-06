import { create } from "zustand";

interface UIState {
  volumeUnit: "L" | "gal";
  selectedTankId: string | null;
  setVolumeUnit: (unit: "L" | "gal") => void;
  setSelectedTankId: (id: string | null) => void;
}

export const useUIStore = create<UIState>((set) => ({
  volumeUnit: "L",
  selectedTankId: null,
  setVolumeUnit: (volumeUnit) => set({ volumeUnit }),
  setSelectedTankId: (selectedTankId) => set({ selectedTankId }),
}));