import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type EventSeverity = 'info' | 'success' | 'warning' | 'error';

export type EventSubsystem =
  | 'core'
  | 'structure'
  | 'schema'
  | 'dependency'
  | 'registry'
  | 'workspace'
  | 'publish'
  | 'permission'
  | 'io';

export interface PlatformEvent {
  id: string;
  timestamp: string;
  subsystem: EventSubsystem;
  category: string;
  type: string;
  severity: EventSeverity;
  message: string;
  actorId: string;
  actorRole: string;
  entityId?: string;
  detail?: string;
}

interface EventState {
  events: PlatformEvent[];
  emit: (event: Omit<PlatformEvent, 'id' | 'timestamp' | 'category'> & { category?: string }) => PlatformEvent;
  clear: () => void;
  exportLog: () => string;
}

const CATEGORY_LABELS: Record<EventSubsystem, string> = {
  core: 'Ядро',
  structure: 'Структура',
  schema: 'Схема',
  dependency: 'Зависимости',
  registry: 'Расширения',
  workspace: 'Пространство',
  publish: 'Публикация',
  permission: 'Доступ',
  io: 'Импорт/Экспорт',
};

export const useEventStore = create<EventState>()(
  persist(
    (set, get) => ({
      events: [
        {
          id: 'evt-boot',
          timestamp: new Date().toISOString(),
          subsystem: 'core',
          category: 'Ядро',
          type: 'system.initialized',
          severity: 'info',
          message: 'Ядро PQnet Core и подсистемы расширений инициализированы',
          actorId: 'system',
          actorRole: 'system',
        },
      ],
      emit: (event) => {
        const record: PlatformEvent = {
          id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          category: event.category ?? CATEGORY_LABELS[event.subsystem] ?? event.subsystem,
          ...event,
        };
        set((state) => ({
          events: [record, ...state.events].slice(0, 300),
        }));
        return record;
      },
      clear: () => set({ events: [] }),
      exportLog: () =>
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            total: get().events.length,
            events: get().events,
          },
          null,
          2,
        ),
    }),
    {
      name: 'pqnet-event-log-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

let actorProvider: () => { actorId: string; actorRole: string } = () => ({
  actorId: 'local-admin',
  actorRole: 'admin',
});

export function bindEventActorProvider(provider: () => { actorId: string; actorRole: string }): void {
  actorProvider = provider;
}

export function emitPlatformEvent(
  subsystem: EventSubsystem,
  type: string,
  message: string,
  severity: EventSeverity = 'info',
  options?: { entityId?: string; detail?: string },
): PlatformEvent {
  const actor = actorProvider();
  return useEventStore.getState().emit({
    subsystem,
    type,
    message,
    severity,
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    entityId: options?.entityId,
    detail: options?.detail,
  });
}
