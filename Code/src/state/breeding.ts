import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { FryStage, ProjectStatus } from "../lib/breeding";

export type BreedingModal = null | "newProject" | "logSpawn" | "conditioning" | "clutch" | "feeding" | "culling";
export interface FeedTimer { label: string; intervalMin: number; lastFedAt: number; stage: FryStage }

interface BreedingState {
  modal: BreedingModal;
  openModal: (m: Exclude<BreedingModal, null>) => void;
  closeModal: () => void;
  statusFilter: ProjectStatus | "All";
  setStatusFilter: (s: ProjectStatus | "All") => void;
  timers: Record<string, FeedTimer>;
  startTimer: (batchId: string, label: string, intervalMin: number, stage: FryStage) => void;
  markFed: (batchId: string, at?: number) => void;
  stopTimer: (batchId: string) => void;
}

const safeStorage = {
  getItem: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  removeItem: (k: string) => { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } },
};

export const useBreedingStore = create<BreedingState>()(
  persist(
    (set) => ({
      modal: null,
      openModal: (modal) => set({ modal }),
      closeModal: () => set({ modal: null }),
      statusFilter: "All",
      setStatusFilter: (statusFilter) => set({ statusFilter }),
      timers: {},
      startTimer: (batchId, label, intervalMin, stage) =>
        set((s) => ({ timers: { ...s.timers, [batchId]: { label, intervalMin, stage, lastFedAt: Date.now() } } })),
      markFed: (batchId, at = Date.now()) =>
        set((s) => (s.timers[batchId] ? { timers: { ...s.timers, [batchId]: { ...s.timers[batchId]!, lastFedAt: at } } } : s)),
      stopTimer: (batchId) =>
        set((s) => {
          const { [batchId]: _gone, ...rest } = s.timers;
          return { timers: rest };
        }),
    }),
    { name: "aquatrak.breeding.timers", storage: createJSONStorage(() => safeStorage), partialize: (s) => ({ timers: s.timers }) },
  ),
);
