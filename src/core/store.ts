import { create } from 'zustand';
import { applyCommand, createInitialSnapshot, type CoreCommand, type CoreSnapshot, type Entity } from './model';
interface CoreState {
  snapshot: CoreSnapshot; history: CoreSnapshot[]; selectedId: string;
  select: (id: string) => void; dispatch: (command: CoreCommand) => void; renameSelected: (name: string) => void; addPage: () => void;
}
export const useCoreStore = create<CoreState>((set, get) => ({
  snapshot: createInitialSnapshot(), history: [], selectedId: 'page-home',
  select: (id) => set({ selectedId: id }),
  dispatch: (command) => set((state) => ({ history: [...state.history, state.snapshot].slice(-30), snapshot: applyCommand(state.snapshot, command) })),
  renameSelected: (name) => get().dispatch({ type: 'entity.rename', entityId: get().selectedId, name }),
  addPage: () => {
    const { snapshot, selectedId } = get(); const selected = snapshot.entities[selectedId];
    const parentId = selected?.type === 'site' || selected?.type === 'menu' || selected?.type === 'section' ? selected.id : 'site-main';
    const id = 'page-' + Math.random().toString(36).slice(2, 8);
    const entity: Entity = { id, type: 'page', name: 'Новая страница', parentId, childIds: [], properties: { path: '/' + id }, status: 'draft', version: 1 };
    get().dispatch({ type: 'entity.create', entity }); set({ selectedId: id });
  },
}));