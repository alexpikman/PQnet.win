import { emitPlatformEvent } from './events';
import {
  useExtensionRegistries,
  type ActionDefinition,
  type ComponentDefinition,
  type DataAdapterDefinition,
  type EntityTypeDefinition,
} from './extensions';
import type { CoreSnapshot } from './model';
import { useCoreStore } from './store';
import { usePanelRegistry } from '../layout/panelRegistry';
import type { PanelDefinition, WorkspaceDefinition } from '../layout/panelTypes';
import { useWorkspaceStore } from '../layout/workspaceStore';

export interface DependencyReference {
  kind: 'entity' | 'component' | 'action' | 'panel' | 'workspace' | 'extension';
  id: string;
  label: string;
}

export interface DependencyCheckResult {
  ok: boolean;
  dependents: DependencyReference[];
  message?: string;
}

export function getEntityTypeDependents(typeKey: string, snapshot?: CoreSnapshot): DependencyReference[] {
  const snap = snapshot ?? useCoreStore.getState().draftSnapshot;
  const { components, actions } = useExtensionRegistries.getState();
  const refs: DependencyReference[] = [];

  for (const entity of Object.values(snap.entities)) {
    if (entity.type === typeKey) {
      refs.push({ kind: 'entity', id: entity.id, label: `Сущность «${entity.name}»` });
    }
  }
  for (const comp of components) {
    if (comp.entityType === typeKey) {
      refs.push({ kind: 'component', id: comp.id, label: `Компонент «${comp.title}»` });
    }
  }
  for (const action of actions) {
    if (action.targetEntityType === typeKey) {
      refs.push({ kind: 'action', id: action.id, label: `Действие «${action.title}»` });
    }
  }
  return refs;
}

export function getDataAdapterDependents(adapterId: string, panels?: PanelDefinition[]): DependencyReference[] {
  const list = panels ?? usePanelRegistry.getState().definitions;
  return list
    .filter((panel) => panel.dataSource === adapterId)
    .map((panel) => ({ kind: 'panel', id: panel.type, label: `Панель «${panel.title}»` }));
}

export function getActionDependents(actionId: string, panels?: PanelDefinition[]): DependencyReference[] {
  const list = panels ?? usePanelRegistry.getState().definitions;
  return list
    .filter((panel) => panel.actions?.some((a) => a.handler === actionId || a.id === actionId))
    .map((panel) => ({ kind: 'panel', id: panel.type, label: `Панель «${panel.title}»` }));
}

export function getComponentDependents(componentKey: string, snapshot?: CoreSnapshot): DependencyReference[] {
  const snap = snapshot ?? useCoreStore.getState().draftSnapshot;
  return Object.values(snap.entities)
    .filter(
      (entity) =>
        entity.properties.componentKey === componentKey || entity.properties.variant === componentKey,
    )
    .map((entity) => ({ kind: 'entity', id: entity.id, label: `Сущность «${entity.name}»` }));
}

export function getPanelDependents(panelType: string, workspaces?: WorkspaceDefinition[]): DependencyReference[] {
  const list = workspaces ?? useWorkspaceStore.getState().workspaces;
  return list
    .filter((ws) => ws.panels.some((p) => p.type === panelType))
    .map((ws) => ({ kind: 'workspace', id: ws.id, label: `Пространство «${ws.name}»` }));
}

export function canRemoveExtension(
  kind: 'entity' | 'data-adapter' | 'action' | 'component' | 'panel',
  key: string,
): DependencyCheckResult {
  const dependents =
    kind === 'entity'
      ? getEntityTypeDependents(key)
      : kind === 'data-adapter'
        ? getDataAdapterDependents(key)
        : kind === 'action'
          ? getActionDependents(key)
          : kind === 'component'
            ? getComponentDependents(key)
            : getPanelDependents(key);

  if (dependents.length === 0) return { ok: true, dependents: [] };

  const preview = dependents
    .slice(0, 3)
    .map((d) => d.label)
    .join(', ');
  const suffix = dependents.length > 3 ? ` и ещё ${dependents.length - 3}` : '';
  const message = `Невозможно удалить «${key}»: используется в ${dependents.length} объектах (${preview}${suffix})`;

  emitPlatformEvent('dependency', 'dependency.removeBlocked', message, 'warning');
  return { ok: false, dependents, message };
}

export function validateBundleExtensionDependencies(params: {
  entityTypes: EntityTypeDefinition[];
  dataAdapters: DataAdapterDefinition[];
  actions: ActionDefinition[];
  components: ComponentDefinition[];
  panels: PanelDefinition[];
}): string[] {
  const errors: string[] = [];
  const entityKeys = new Set(params.entityTypes.map((e) => e.typeKey));
  const adapterIds = new Set(params.dataAdapters.map((a) => a.id));
  const actionIds = new Set(params.actions.map((a) => a.id));
  const allExtensionIds = new Set([
    ...params.entityTypes.map((e) => e.id),
    ...params.dataAdapters.map((a) => a.id),
    ...params.actions.map((a) => a.id),
    ...params.components.map((c) => c.id),
    ...params.panels.map((p) => p.type),
  ]);

  for (const comp of params.components) {
    if (!entityKeys.has(comp.entityType)) {
      errors.push(`Компонент «${comp.title}» ссылается на неизвестный тип сущности «${comp.entityType}»`);
    }
  }

  for (const panel of params.panels) {
    if (panel.dataSource && !adapterIds.has(panel.dataSource)) {
      errors.push(`Панель «${panel.title}» ссылается на отсутствующий источник данных «${panel.dataSource}»`);
    }
    for (const act of panel.actions ?? []) {
      if (!actionIds.has(act.handler)) {
        errors.push(`Панель «${panel.title}» ссылается на отсутствующее действие «${act.handler}»`);
      }
    }
  }

  for (const ext of [...params.entityTypes, ...params.dataAdapters, ...params.actions, ...params.components]) {
    for (const dep of ext.dependencies ?? []) {
      if (!allExtensionIds.has(dep)) {
        errors.push(`Расширение «${ext.title}» требует отсутствующую зависимость «${dep}»`);
      }
    }
  }

  return errors;
}
