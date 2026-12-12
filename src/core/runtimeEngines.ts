import { emitPlatformEvent, useEventStore } from './events';
import {
  useExtensionRegistries,
  type DataAdapterDefinition,
  type DataAdapterFilterRule,
} from './extensions';
import { checkPermission } from './permissions';
import { useCoreStore } from './store';
import { useWorkspaceStore } from '../layout/workspaceStore';
import { getPanelDefinition } from '../layout/panelRegistry';

export interface DataRecord {
  id: string;
  name: string;
  detail: string;
  badge?: string;
  entityId?: string;
}

function matchesFilter(record: Record<string, unknown>, filter: DataAdapterFilterRule): boolean {
  const raw = record[filter.field];
  const left = String(raw ?? '').toLowerCase();
  const right = filter.value.toLowerCase();
  if (filter.operator === 'equals') return left === right;
  if (filter.operator === 'notEquals') return left !== right;
  return left.includes(right);
}

export function resolveDataAdapter(
  adapterId: string,
  runtimeSettings?: Record<string, unknown>,
): { adapter: DataAdapterDefinition | null; records: DataRecord[] } {
  const { dataAdapters, entityTypes, actions, components } = useExtensionRegistries.getState();
  const adapter = dataAdapters.find((item) => item.id === adapterId) ?? null;
  if (!adapter) return { adapter: null, records: [] };

  const core = useCoreStore.getState();
  const workspaceState = useWorkspaceStore.getState();
  const eventState = useEventStore.getState();

  let records: DataRecord[] = [];

  if (adapter.sourceKind === 'entities') {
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
    if (adapter.sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    } else if (adapter.sortBy === 'version') {
      list.sort((a, b) => a.version - b.version);
    } else if (adapter.sortBy === 'type') {
      list.sort((a, b) => a.type.localeCompare(b.type));
    }
    if (adapter.sortDirection === 'desc') list.reverse();

    records = list.map((entity) => ({
      id: entity.id,
      entityId: entity.id,
      name: entity.name,
      detail: `${typeLabelMap.get(entity.type) ?? entity.type} · v${entity.version}`,
      badge: entity.visible ? 'Видимый' : 'Скрыт',
    }));
  } else if (adapter.sourceKind === 'workspaces') {
    const active = workspaceState.workspaces.find((w) => w.id === workspaceState.activeWorkspaceId);
    records = (active?.panels ?? []).map((panel) => {
      let title = panel.title ?? panel.type;
      try {
        title = panel.title ?? getPanelDefinition(panel.type).title;
      } catch {
        // fallback to panel.type
      }
      return {
        id: panel.id,
        name: title,
        detail: `${panel.dock} · ${panel.size.width}×${panel.size.height}`,
      };
    });
  } else if (adapter.sourceKind === 'events') {
    records = eventState.events.map((evt) => ({
      id: evt.id,
      name: evt.message,
      detail: `${evt.subsystem} · ${new Date(evt.timestamp).toLocaleTimeString('ru-RU')}`,
    }));
  } else if (adapter.sourceKind === 'versions') {
    records = core.releases.map((rel) => ({
      id: rel.id,
      name: rel.label,
      detail: `rev.${rel.snapshot.revision} · ${new Date(rel.publishedAt).toLocaleString('ru-RU')}`,
    }));
  } else if (adapter.sourceKind === 'assets') {
    records = core.assets.map((asset) => ({
      id: asset.id,
      name: asset.name,
      detail: `${asset.kind.toUpperCase()} · ${asset.category}`,
    }));
  } else if (adapter.sourceKind === 'components') {
    records = [
      { id: 'core', name: 'PQnet Core', detail: `${Object.keys(core.draftSnapshot.entities).length} сущностей` },
      { id: 'entity-reg', name: 'Entity Registry', detail: `${entityTypes.length} типов` },
      { id: 'adapter-reg', name: 'Data Adapter Registry', detail: `${dataAdapters.length} адаптеров` },
      { id: 'action-reg', name: 'Action Registry', detail: `${actions.length} действий` },
      { id: 'comp-reg', name: 'Component Registry', detail: `${components.length} компонентов` },
    ];
  }

  const rawLimit = runtimeSettings?.limit ?? adapter.defaultLimit ?? 20;
  const limit = Math.max(1, Math.min(100, Number(rawLimit) || 20));
  return { adapter, records: records.slice(0, limit) };
}

export interface ActionExecutionResult {
  ok: boolean;
  message: string;
}

export function executePlatformAction(
  actionId: string,
  context?: { entityId?: string; onNotify?: (msg: string) => void },
): ActionExecutionResult {
  const action = useExtensionRegistries.getState().actions.find((item) => item.id === actionId);
  if (!action) {
    return { ok: false, message: `Действие «${actionId}» не найдено в Action Registry` };
  }

  for (const perm of action.permissions ?? []) {
    if (!checkPermission(perm, action.title)) {
      const msg = `Нет прав для выполнения действия «${action.title}»`;
      context?.onNotify?.(msg);
      return { ok: false, message: msg };
    }
  }

  const core = useCoreStore.getState();

  switch (action.operation) {
    case 'select-entity': {
      if (context?.entityId && core.draftSnapshot.entities[context.entityId]) {
        core.select(context.entityId);
        return { ok: true, message: `Выбрана сущность ${core.draftSnapshot.entities[context.entityId].name}` };
      }
      return { ok: false, message: 'Не указана сущность для открытия' };
    }
    case 'create-entity': {
      const entityType = action.targetEntityType ?? 'page';
      const createdId = core.createEntity(entityType);
      const msg = createdId ? `Создан элемент типа «${entityType}»` : 'Не удалось создать элемент';
      context?.onNotify?.(msg);
      return { ok: Boolean(createdId), message: msg };
    }
    case 'update-entity-prop': {
      const targetId = context?.entityId ?? core.selectedId;
      if (!targetId || !action.propKey) {
        return { ok: false, message: 'Не заданы цель или свойство для обновления' };
      }
      core.updateProperties(targetId, { [action.propKey]: action.propValue ?? '' });
      const msg = `Свойство «${action.propKey}» обновлено`;
      context?.onNotify?.(msg);
      return { ok: true, message: msg };
    }
    case 'toggle-entity-visibility': {
      const targetId = context?.entityId ?? core.selectedId;
      if (!targetId) return { ok: false, message: 'Выберите элемент' };
      core.toggleVisibility(targetId);
      const msg = 'Видимость элемента переключена';
      context?.onNotify?.(msg);
      return { ok: true, message: msg };
    }
    case 'set-canvas-mode': {
      if (action.targetMode) core.setMode(action.targetMode);
      return { ok: true, message: `Режим изменён на ${action.targetMode ?? 'edit'}` };
    }
    case 'publish-draft': {
      const res = core.publishDraft();
      context?.onNotify?.(res.message);
      return { ok: res.ok, message: res.message };
    }
    case 'notify': {
      const msg = action.message || action.title;
      emitPlatformEvent('core', `action.${action.id}`, msg, 'info');
      context?.onNotify?.(msg);
      return { ok: true, message: msg };
    }
    case 'refresh': {
      const msg = 'Данные источника обновлены';
      emitPlatformEvent('registry', 'adapter.refreshed', msg, 'info');
      context?.onNotify?.(msg);
      return { ok: true, message: msg };
    }
  }
}
