import { emitPlatformEvent, useEventStore } from '../core/events';
import {
  useExtensionRegistries,
  type ActionDefinition,
  type DataAdapterDefinition,
  type DataAdapterFilterRule,
} from '../core/extensions';
import { useCoreStore } from '../core/store';
import { getPanelDefinition } from '../layout/panelRegistry';
import { useWorkspaceStore } from '../layout/workspaceStore';

export interface DataRecord {
  id: string;
  name: string;
  detail: string;
  badge?: string;
  entityId?: string;
}

export type DataAdapterProvider = (
  adapter: DataAdapterDefinition,
  runtimeSettings?: Record<string, unknown>,
) => DataRecord[];

export interface ActionExecutionContext {
  entityId?: string;
  onNotify?: (msg: string) => void;
}

export interface ActionExecutionResult {
  ok: boolean;
  message: string;
}

export type ActionHandler = (
  action: ActionDefinition,
  context?: ActionExecutionContext,
) => ActionExecutionResult;

const dataProviderMap = new Map<string, DataAdapterProvider>();
const actionHandlerMap = new Map<string, ActionHandler>();

export function registerDataAdapterProvider(sourceKind: string, provider: DataAdapterProvider): void {
  dataProviderMap.set(sourceKind, provider);
}

export function getDataAdapterProvider(sourceKind: string): DataAdapterProvider | undefined {
  return dataProviderMap.get(sourceKind);
}

export function getRegisteredSourceKinds(): string[] {
  return [...dataProviderMap.keys()];
}

export function registerActionHandler(operation: string, handler: ActionHandler): void {
  actionHandlerMap.set(operation, handler);
}

export function getActionHandler(operation: string): ActionHandler | undefined {
  return actionHandlerMap.get(operation);
}

export function getRegisteredActionOperations(): string[] {
  return [...actionHandlerMap.keys()];
}

function matchesFilter(record: Record<string, unknown>, filter: DataAdapterFilterRule): boolean {
  const raw = record[filter.field];
  const left = String(raw ?? '').toLowerCase();
  const right = filter.value.toLowerCase();
  if (filter.operator === 'equals') return left === right;
  if (filter.operator === 'notEquals') return left !== right;
  return left.includes(right);
}

// Register Built-in Data Adapter Providers
registerDataAdapterProvider('entities', (adapter) => {
  const core = useCoreStore.getState();
  const { entityTypes } = useExtensionRegistries.getState();
  const typeLabelMap = new Map(entityTypes.map((item) => [item.typeKey, item.title]));
  let list = Object.values(core.draftSnapshot.entities);
  for (const rule of adapter.filters) {
    list = list.filter((entity) =>
      matchesFilter(
        {
          type: entity.type,
          status: entity.status,
          visible: entity.visible,
          parentId: entity.parentId ?? '',
          name: entity.name,
        },
        rule,
      ),
    );
  }
  if (adapter.sortBy === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  else if (adapter.sortBy === 'version') list.sort((a, b) => a.version - b.version);
  else if (adapter.sortBy === 'type') list.sort((a, b) => a.type.localeCompare(b.type));
  if (adapter.sortDirection === 'desc') list.reverse();

  return list.map((entity) => ({
    id: entity.id,
    entityId: entity.id,
    name: entity.name,
    detail: `${typeLabelMap.get(entity.type) ?? entity.type} · ${entity.status} · v${entity.version}`,
    badge: entity.visible ? 'Видимый' : 'Скрыт',
  }));
});

registerDataAdapterProvider('workspaces', () => {
  const workspaceState = useWorkspaceStore.getState();
  const active = workspaceState.workspaces.find((w) => w.id === workspaceState.activeWorkspaceId);
  return (active?.panels ?? []).map((panel) => {
    let title = panel.title ?? panel.type;
    try {
      title = panel.title ?? getPanelDefinition(panel.type).title;
    } catch {
      // fallback
    }
    return {
      id: panel.id,
      name: title,
      detail: `${panel.dock} · ${panel.size.width}×${panel.size.height}`,
    };
  });
});

registerDataAdapterProvider('events', () => {
  return useEventStore.getState().events.map((evt) => ({
    id: evt.id,
    entityId: evt.entityId,
    name: evt.message,
    detail: `${evt.category} · ${evt.actorRole} · ${new Date(evt.timestamp).toLocaleTimeString('ru-RU')}`,
  }));
});

registerDataAdapterProvider('versions', () => {
  return useCoreStore.getState().releases.map((rel) => ({
    id: rel.id,
    name: rel.label,
    detail: `rev.${rel.revision} · ${new Date(rel.publishedAt).toLocaleString('ru-RU')}`,
  }));
});

registerDataAdapterProvider('assets', () => {
  return useCoreStore.getState().assets.map((asset) => ({
    id: asset.id,
    name: asset.name,
    detail: `${asset.kind.toUpperCase()} · ${asset.category}`,
  }));
});

registerDataAdapterProvider('components', () => {
  const core = useCoreStore.getState();
  const { entityTypes, dataAdapters, actions, components } = useExtensionRegistries.getState();
  return [
    { id: 'core', name: 'PQnet Core', detail: `${Object.keys(core.draftSnapshot.entities).length} сущностей` },
    { id: 'entity-reg', name: 'Entity Registry', detail: `${entityTypes.length} типов` },
    { id: 'adapter-reg', name: 'Data Adapter Registry', detail: `${dataAdapters.length} адаптеров` },
    { id: 'action-reg', name: 'Action Registry', detail: `${actions.length} действий` },
    { id: 'comp-reg', name: 'Component Registry', detail: `${components.length} компонентов` },
  ];
});

// Register Built-in Action Handlers
registerActionHandler('select-entity', (_action, context) => {
  const core = useCoreStore.getState();
  if (context?.entityId && core.draftSnapshot.entities[context.entityId]) {
    core.select(context.entityId);
    return { ok: true, message: `Выбрана сущность ${core.draftSnapshot.entities[context.entityId].name}` };
  }
  return { ok: false, message: 'Не указана сущность для открытия' };
});

registerActionHandler('create-entity', (action, context) => {
  const entityType = action.targetEntityType ?? 'page';
  const createdId = useCoreStore.getState().createEntity(entityType);
  const msg = createdId ? `Создан элемент типа «${entityType}»` : 'Не удалось создать элемент';
  context?.onNotify?.(msg);
  return { ok: Boolean(createdId), message: msg };
});

registerActionHandler('update-entity-prop', (action, context) => {
  const core = useCoreStore.getState();
  const targetId = context?.entityId ?? core.selectedId;
  if (!targetId || !action.propKey) {
    return { ok: false, message: 'Не заданы цель или свойство для обновления' };
  }
  core.updateProperties(targetId, { [action.propKey]: action.propValue ?? '' });
  const msg = `Свойство «${action.propKey}» обновлено`;
  context?.onNotify?.(msg);
  return { ok: true, message: msg };
});

registerActionHandler('toggle-entity-visibility', (_action, context) => {
  const core = useCoreStore.getState();
  const targetId = context?.entityId ?? core.selectedId;
  if (!targetId) return { ok: false, message: 'Выберите элемент' };
  core.toggleVisibility(targetId);
  const msg = 'Видимость элемента переключена';
  context?.onNotify?.(msg);
  return { ok: true, message: msg };
});

registerActionHandler('set-canvas-mode', (action) => {
  if (action.targetMode) useCoreStore.getState().setMode(action.targetMode);
  return { ok: true, message: `Режим изменён на ${action.targetMode ?? 'edit'}` };
});

registerActionHandler('publish-draft', (_action, context) => {
  const res = useCoreStore.getState().publishDraft();
  context?.onNotify?.(res.message);
  return { ok: res.ok, message: res.message };
});

registerActionHandler('notify', (action, context) => {
  const msg = action.message || action.title;
  emitPlatformEvent('core', `action.${action.id}`, msg, 'info');
  context?.onNotify?.(msg);
  return { ok: true, message: msg };
});

registerActionHandler('refresh', (_action, context) => {
  const msg = 'Данные источника обновлены';
  emitPlatformEvent('registry', 'adapter.refreshed', msg, 'info');
  context?.onNotify?.(msg);
  return { ok: true, message: msg };
});
