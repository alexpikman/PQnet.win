import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getPanelDefinition } from './panelRegistry';
import type { DockSide, PanelGroup, PanelInstance, WorkspaceDefinition, WorkspaceSnapshot } from './panelTypes';
import { emitPlatformEvent } from '../core/events';

const now = () => new Date().toISOString();
const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

function createPanel(type: string, dock: DockSide, order: number, collapsed = false): PanelInstance {
  const definition = getPanelDefinition(type);
  return {
    id: uid(type),
    type,
    groupId: null,
    dock,
    order,
    size: { ...definition.defaultSize },
    collapsed,
    pinned: false,
    visible: true,
    settings: {},
  };
}

function buildDefaultWorkspace(): WorkspaceDefinition {
  const structure = createPanel('structure', 'left', 0);
  const inspector = createPanel('inspector', 'right', 0);
  const activity = createPanel('activity', 'bottom', 0);
  const consolePanel = createPanel('console', 'bottom', 1);
  const versions = createPanel('versions', 'bottom', 2);
  const bottomGroupId = 'group-system-bottom';

  activity.groupId = bottomGroupId;
  consolePanel.groupId = bottomGroupId;
  versions.groupId = bottomGroupId;

  return {
    id: 'workspace-default',
    name: 'Общее',
    description: 'Основное рабочее пространство PQnet Studio',
    icon: 'layout-dashboard',
    system: true,
    createdAt: now(),
    updatedAt: now(),
    panels: [structure, inspector, activity, consolePanel, versions],
    groups: [
      {
        id: bottomGroupId,
        title: 'Система и версии',
        panelIds: [activity.id, consolePanel.id, versions.id],
        activePanelId: activity.id,
        dock: 'bottom',
        order: 0,
      },
    ],
  };
}

function buildContentWorkspace(): WorkspaceDefinition {
  const structure = createPanel('structure', 'left', 0);
  const pages = createPanel('pages', 'left', 1);
  const components = createPanel('components', 'left', 2);
  const assets = createPanel('assets', 'right', 0);
  const inspector = createPanel('inspector', 'right', 1);
  const leftGroup = 'group-content-left';
  const rightGroup = 'group-content-right';
  structure.groupId = leftGroup;
  pages.groupId = leftGroup;
  components.groupId = leftGroup;
  inspector.groupId = rightGroup;
  assets.groupId = rightGroup;

  return {
    id: 'workspace-content',
    name: 'Контент и конструктор',
    description: 'Структура, страницы, каталог компонентов и медиатека',
    icon: 'layout-dashboard',
    system: true,
    createdAt: now(),
    updatedAt: now(),
    panels: [structure, pages, components, inspector, assets],
    groups: [
      {
        id: leftGroup,
        title: 'Навигация и блоки',
        panelIds: [structure.id, pages.id, components.id],
        activePanelId: structure.id,
        dock: 'left',
        order: 0,
      },
      {
        id: rightGroup,
        title: 'Свойства и ресурсы',
        panelIds: [inspector.id, assets.id],
        activePanelId: inspector.id,
        dock: 'right',
        order: 0,
      },
    ],
  };
}

function buildDevWorkspace(): WorkspaceDefinition {
  const components = createPanel('components', 'left', 0);
  const inspector = createPanel('inspector', 'right', 0);
  const consolePanel = createPanel('console', 'bottom', 0);
  const versions = createPanel('versions', 'bottom', 1);
  const activity = createPanel('activity', 'bottom', 2);
  const bottomGroup = 'group-dev-bottom';
  consolePanel.groupId = bottomGroup;
  versions.groupId = bottomGroup;
  activity.groupId = bottomGroup;

  return {
    id: 'workspace-development',
    name: 'Архитектура и релизы',
    description: 'Компоненты, диагностика совместимости, события и откат',
    icon: 'layout-dashboard',
    system: true,
    createdAt: now(),
    updatedAt: now(),
    panels: [components, inspector, consolePanel, versions, activity],
    groups: [
      {
        id: bottomGroup,
        title: 'Диагностика и версии',
        panelIds: [consolePanel.id, versions.id, activity.id],
        activePanelId: consolePanel.id,
        dock: 'bottom',
        order: 0,
      },
    ],
  };
}

const initialWorkspaces: WorkspaceDefinition[] = [
  buildDefaultWorkspace(),
  buildContentWorkspace(),
  buildDevWorkspace(),
];

const initialSnapshot: WorkspaceSnapshot = {
  version: 1,
  activeWorkspaceId: 'workspace-default',
  workspaces: initialWorkspaces,
};

function normalizeMembership(panels: PanelInstance[], groups: PanelGroup[]) {
  const panelIds = new Set(panels.map((panel) => panel.id));
  const normalizedGroups = groups
    .map((group) => {
      const ids = [...new Set(group.panelIds)].filter((panelId) => panelIds.has(panelId));
      return {
        ...group,
        panelIds: ids,
        activePanelId: ids.includes(group.activePanelId) ? group.activePanelId : ids[0] ?? '',
      };
    })
    .filter((group) => group.panelIds.length > 1);
  const membership = new Map(
    normalizedGroups.flatMap((group) => group.panelIds.map((panelId) => [panelId, group.id] as const)),
  );
  return {
    groups: normalizedGroups,
    panels: panels.map((panel) => ({ ...panel, groupId: membership.get(panel.id) ?? null })),
  };
}

interface WorkspaceState extends WorkspaceSnapshot {
  setActiveWorkspace: (workspaceId: string) => void;
  createWorkspace: (name: string, description?: string) => string;
  duplicateWorkspace: (workspaceId: string) => string;
  renameWorkspace: (workspaceId: string, name: string) => void;
  deleteWorkspace: (workspaceId: string) => void;
  addPanel: (type: string, dock?: DockSide) => string;
  removePanel: (panelId: string) => void;
  movePanel: (panelId: string, dock: DockSide, order?: number) => void;
  resizePanel: (panelId: string, size: { width: number; height: number }) => void;
  togglePanel: (panelId: string) => void;
  createGroup: (title: string, panelIds: string[]) => string;
  addToGroup: (groupId: string, panelId: string) => void;
  removeFromGroup: (panelId: string) => void;
  activateGroupPanel: (groupId: string, panelId: string) => void;
  updatePanelSettings: (panelId: string, settings: Record<string, unknown>) => void;
  resetWorkspace: (workspaceId?: string) => void;
  importSnapshot: (snapshot: WorkspaceSnapshot) => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      ...initialSnapshot,
      setActiveWorkspace: (workspaceId) => {
        const target = get().workspaces.find((workspace) => workspace.id === workspaceId);
        if (target) {
          set({ activeWorkspaceId: workspaceId });
          emitPlatformEvent('workspace', 'workspace.switched', `Активировано пространство «${target.name}»`, 'info');
        }
      },
      createWorkspace: (name, description = '') => {
        const workspaceId = uid('workspace');
        const workspace: WorkspaceDefinition = {
          id: workspaceId,
          name: name.trim() || 'Новое пространство',
          description,
          icon: 'layout-dashboard',
          system: false,
          createdAt: now(),
          updatedAt: now(),
          panels: [createPanel('structure', 'left', 0), createPanel('inspector', 'right', 0)],
          groups: [],
        };
        set((state) => ({ workspaces: [...state.workspaces, workspace], activeWorkspaceId: workspaceId }));
        emitPlatformEvent('workspace', 'workspace.created', `Создано рабочее пространство «${workspace.name}»`, 'success');
        return workspaceId;
      },
      duplicateWorkspace: (workspaceId) => {
        const source = get().workspaces.find((item) => item.id === workspaceId);
        if (!source) throw new Error('Workspace not found');
        const newId = uid('workspace');
        const panelIdMap = new Map(source.panels.map((panel) => [panel.id, uid(panel.type)]));
        const groupIdMap = new Map(source.groups.map((group) => [group.id, uid('group')]));
        const copy: WorkspaceDefinition = {
          ...source,
          id: newId,
          name: `${source.name} (копия)`,
          system: false,
          createdAt: now(),
          updatedAt: now(),
          panels: source.panels.map((panel) => ({
            ...panel,
            id: panelIdMap.get(panel.id)!,
            groupId: panel.groupId ? groupIdMap.get(panel.groupId) ?? null : null,
            size: { ...panel.size },
            settings: { ...panel.settings },
          })),
          groups: source.groups.map((group) => ({
            ...group,
            id: groupIdMap.get(group.id)!,
            panelIds: group.panelIds.map((panelId) => panelIdMap.get(panelId) ?? panelId),
            activePanelId: panelIdMap.get(group.activePanelId) ?? '',
          })),
        };
        set((state) => ({ workspaces: [...state.workspaces, copy], activeWorkspaceId: newId }));
        emitPlatformEvent('workspace', 'workspace.duplicated', `Создана копия пространства «${copy.name}»`, 'info');
        return newId;
      },
      renameWorkspace: (workspaceId, name) =>
        set((state) => ({
          workspaces: state.workspaces.map((item) =>
            item.id === workspaceId && !item.system ? { ...item, name: name.trim() || item.name, updatedAt: now() } : item,
          ),
        })),
      deleteWorkspace: (workspaceId) =>
        set((state) => {
          const target = state.workspaces.find((item) => item.id === workspaceId);
          if (!target || target.system || state.workspaces.length <= 1) return state;
          const workspaces = state.workspaces.filter((item) => item.id !== workspaceId);
          return {
            workspaces,
            activeWorkspaceId: state.activeWorkspaceId === workspaceId ? workspaces[0].id : state.activeWorkspaceId,
          };
        }),
      addPanel: (type, dock = 'right') => {
        const workspace = get().workspaces.find((item) => item.id === get().activeWorkspaceId);
        if (!workspace) throw new Error('Workspace not found');
        const definition = getPanelDefinition(type);
        if (definition.placement?.allowedDocks?.length && !definition.placement.allowedDocks.includes(dock)) {
          throw new Error('Эта панель запрещена в выбранной зоне размещения');
        }
        if ((definition.singleton || definition.placement?.singleton) && workspace.panels.some((panel) => panel.type === type)) {
          throw new Error('Этот тип панели можно добавить только один раз');
        }
        const panel = createPanel(type, dock, workspace.panels.length);
        set((state) => ({
          workspaces: state.workspaces.map((item) =>
            item.id === state.activeWorkspaceId ? { ...item, panels: [...item.panels, panel], updatedAt: now() } : item,
          ),
        }));
        emitPlatformEvent('workspace', 'panel.added', `Добавлена панель «${definition.title}»`, 'info');
        return panel.id;
      },
      removePanel: (panelId) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) => {
            if (workspace.id !== state.activeWorkspaceId) return workspace;
            const normalized = normalizeMembership(
              workspace.panels.filter((panel) => panel.id !== panelId),
              workspace.groups.map((group) => ({ ...group, panelIds: group.panelIds.filter((item) => item !== panelId) })),
            );
            return { ...workspace, ...normalized, updatedAt: now() };
          }),
        })),
      movePanel: (panelId, dock, order) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) => {
            if (workspace.id !== state.activeWorkspaceId) return workspace;
            const panels = workspace.panels.map((panel) =>
              panel.id === panelId ? { ...panel, dock, order: order ?? panel.order } : panel,
            );
            const groups = workspace.groups.map((group) => ({
              ...group,
              panelIds: group.panelIds.filter((item) => item !== panelId),
            }));
            return { ...workspace, ...normalizeMembership(panels, groups), updatedAt: now() };
          }),
        })),
      resizePanel: (panelId, size) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) =>
            workspace.id === state.activeWorkspaceId
              ? {
                  ...workspace,
                  panels: workspace.panels.map((panel) => {
                    if (panel.id !== panelId) return panel;
                    const minimum = getPanelDefinition(panel.type).minSize ?? { width: 160, height: 120 };
                    return {
                      ...panel,
                      size: {
                        width: Math.max(minimum.width, Math.min(1200, Math.round(size.width))),
                        height: Math.max(minimum.height, Math.min(1200, Math.round(size.height))),
                      },
                    };
                  }),
                  updatedAt: now(),
                }
              : workspace,
          ),
        })),
      togglePanel: (panelId) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) =>
            workspace.id === state.activeWorkspaceId
              ? {
                  ...workspace,
                  panels: workspace.panels.map((panel) =>
                    panel.id === panelId ? { ...panel, collapsed: !panel.collapsed } : panel,
                  ),
                  updatedAt: now(),
                }
              : workspace,
          ),
        })),
      createGroup: (title, panelIds) => {
        const workspace = get().workspaces.find((item) => item.id === get().activeWorkspaceId);
        if (!workspace) throw new Error('Workspace not found');
        const selected = [...new Set(panelIds)].filter((panelId) => workspace.panels.some((panel) => panel.id === panelId));
        if (selected.length < 2) throw new Error('Группа требует минимум две панели');
        const groupId = uid('group');
        const group: PanelGroup = {
          id: groupId,
          title: title.trim() || 'Группа панелей',
          panelIds: selected,
          activePanelId: selected[0],
          dock: workspace.panels.find((panel) => panel.id === selected[0])?.dock ?? 'center',
          order: workspace.groups.length,
        };
        set((state) => ({
          workspaces: state.workspaces.map((item) => {
            if (item.id !== state.activeWorkspaceId) return item;
            const remainingGroups = item.groups
              .map((existing) => ({
                ...existing,
                panelIds: existing.panelIds.filter((panelId) => !selected.includes(panelId)),
              }))
              .filter((existing) => existing.panelIds.length > 1);
            const survivingIds = new Set(remainingGroups.flatMap((existing) => existing.panelIds));
            return {
              ...item,
              panels: item.panels.map((panel) =>
                selected.includes(panel.id)
                  ? { ...panel, groupId, dock: group.dock }
                  : { ...panel, groupId: survivingIds.has(panel.id) ? panel.groupId : null },
              ),
              groups: [...remainingGroups, group],
              updatedAt: now(),
            };
          }),
        }));
        return groupId;
      },
      addToGroup: (groupId, panelId) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) => {
            if (workspace.id !== state.activeWorkspaceId) return workspace;
            const targetGroup = workspace.groups.find((item) => item.id === groupId);
            if (!targetGroup || !workspace.panels.some((panel) => panel.id === panelId)) return workspace;
            const groups = workspace.groups.map((group) =>
              group.id === groupId
                ? { ...group, panelIds: [...new Set([...group.panelIds, panelId])] }
                : { ...group, panelIds: group.panelIds.filter((value) => value !== panelId) },
            );
            const panels = workspace.panels.map((panel) =>
              panel.id === panelId ? { ...panel, dock: targetGroup.dock } : panel,
            );
            return { ...workspace, ...normalizeMembership(panels, groups), updatedAt: now() };
          }),
        })),
      removeFromGroup: (panelId) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) => {
            if (workspace.id !== state.activeWorkspaceId) return workspace;
            const groups = workspace.groups.map((group) => ({
              ...group,
              panelIds: group.panelIds.filter((item) => item !== panelId),
            }));
            return { ...workspace, ...normalizeMembership(workspace.panels, groups), updatedAt: now() };
          }),
        })),
      activateGroupPanel: (groupId, panelId) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) =>
            workspace.id === state.activeWorkspaceId
              ? {
                  ...workspace,
                  groups: workspace.groups.map((group) =>
                    group.id === groupId && group.panelIds.includes(panelId) ? { ...group, activePanelId: panelId } : group,
                  ),
                }
              : workspace,
          ),
        })),
      updatePanelSettings: (panelId, settings) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) =>
            workspace.id === state.activeWorkspaceId
              ? {
                  ...workspace,
                  panels: workspace.panels.map((panel) =>
                    panel.id === panelId ? { ...panel, settings: { ...panel.settings, ...settings } } : panel,
                  ),
                  updatedAt: now(),
                }
              : workspace,
          ),
        })),
      resetWorkspace: (workspaceId = get().activeWorkspaceId) =>
        set((state) => ({
          workspaces: state.workspaces.map((workspace) =>
            workspace.id === workspaceId
              ? workspace.id === 'workspace-content'
                ? buildContentWorkspace()
                : workspace.id === 'workspace-development'
                  ? buildDevWorkspace()
                  : { ...buildDefaultWorkspace(), id: workspace.id, name: workspace.name, system: workspace.system }
              : workspace,
          ),
        })),
      importSnapshot: (snapshot) => {
        if (!snapshot?.workspaces?.length) return;
        set({
          version: 1,
          activeWorkspaceId: snapshot.activeWorkspaceId,
          workspaces: snapshot.workspaces,
        });
      },
    }),
    {
      name: 'pqnet-workspace-engine-v2',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      partialize: (state) => ({
        version: state.version,
        activeWorkspaceId: state.activeWorkspaceId,
        workspaces: state.workspaces,
      }),
      migrate: (persisted) => {
        const value = persisted as Partial<WorkspaceSnapshot> | undefined;
        if (!value || value.version !== 1 || !Array.isArray(value.workspaces)) return initialSnapshot;
        return { ...initialSnapshot, ...value };
      },
    },
  ),
);
