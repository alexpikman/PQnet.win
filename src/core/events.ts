import { create } from 'zustand';

export type EventSeverity = 'info' | 'success' | 'warning' | 'error';

export type EventSubsystem =
  | 'core'
  | 'structure'
  | 'schema'
  | 'registry'
  | 'workspace'
  | 'publish'
  | 'permission'
  | 'io';

export interface PlatformEvent {
  id: string;
  timestamp: string;
  subsystem: EventSubsystem;
  type: string;
  severity: EventSeverity;
  message: string;
  detail?: string;
}

interface EventState {
  events: PlatformEvent[];
  emit: (event: Omit<PlatformEvent, 'id' | 'timestamp'>) => PlatformEvent;
  clear: () => void;
}

export const useEventStore = create<EventState>((set) => ({
  events: [
    {
      id: 'evt-boot',
      timestamp: new Date().toISOString(),
      subsystem: 'core',
      type: 'system.initialized',
      severity: 'info',
      message: 'Ядро PQnet Core и подсистемы расширений инициализированы',
    },
  ],
  emit: (event) => {
    const record: PlatformEvent = {
      id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...event,
    };
    set((state) => ({
      events: [record, ...state.events].slice(0, 120),
    }));
    return record;
  },
  clear: () => set({ events: [] }),
}));

export function emitPlatformEvent(
  subsystem: EventSubsystem,
  type: string,
  message: string,
  severity: EventSeverity = 'info',
  detail?: string,
): PlatformEvent {
  return useEventStore.getState().emit({ subsystem, type, message, severity, detail });
}
