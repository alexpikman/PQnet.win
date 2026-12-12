import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type PanelId = 'structure' | 'inspector';
type DockSide = 'left' | 'right';

interface LayoutState {
  structureAtLeft: boolean;
  structureWidth: number;
  inspectorWidth: number;
  structureCollapsed: boolean;
  inspectorCollapsed: boolean;
  setPanelWidth: (panel: PanelId, width: number) => void;
  togglePanel: (panel: PanelId) => void;
  movePanel: (panel: PanelId, side: DockSide) => void;
  resetLayout: () => void;
}

const defaults = {
  structureAtLeft: true,
  structureWidth: 258,
  inspectorWidth: 278,
  structureCollapsed: false,
  inspectorCollapsed: false,
};

export const useLayoutStore = create<LayoutState>()(persist((set) => ({
  ...defaults,
  setPanelWidth: (panel, width) => set(panel === 'structure'
    ? { structureWidth: Math.min(440, Math.max(190, Math.round(width))) }
    : { inspectorWidth: Math.min(480, Math.max(210, Math.round(width))) }),
  togglePanel: (panel) => set((state) => panel === 'structure'
    ? { structureCollapsed: !state.structureCollapsed }
    : { inspectorCollapsed: !state.inspectorCollapsed }),
  movePanel: (panel, side) => set({
    structureAtLeft: panel === 'structure' ? side === 'left' : side !== 'left',
  }),
  resetLayout: () => set(defaults),
}), {
  name: 'pqnet-studio-layout-v1',
  storage: createJSONStorage(() => localStorage),
  partialize: (state) => ({
    structureAtLeft: state.structureAtLeft,
    structureWidth: state.structureWidth,
    inspectorWidth: state.inspectorWidth,
    structureCollapsed: state.structureCollapsed,
    inspectorCollapsed: state.inspectorCollapsed,
  }),
}));
