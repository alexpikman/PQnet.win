import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  applyCommand,
  createInitialSnapshot,
  type CoreCommand,
  type CoreSnapshot,
  type Entity,
} from './model';
import { emitPlatformEvent } from './events';
import { checkPermission } from './permissions';
import {
  canAttachChild,
  canChangeEntityType,
  validateSnapshot,
  type CompatibilityReport,
  type PublishPolicy,
} from './schemaEngine';
import { useExtensionRegistries } from './extensions';
import { migrateSnapshotIfNeeded, type ReleaseRecord } from './versioning';

export type StudioMode = 'edit' | 'preview' | 'structure';
export type ViewportPreset = 'desktop' | 'tablet' | 'mobile';
export type PreviewSource = 'draft' | 'published';
export type ThemeMode = 'pearl' | 'glass';

export interface MediaAsset {
  id: string;
  name: string;
  kind: 'gradient' | 'pattern' | 'image';
  category: string;
  url: string;
}

const DEFAULT_ASSETS: MediaAsset[] = [
  {
    id: 'asset-pearl-mesh',
    name: 'Перламутровый градиент',
    kind: 'gradient',
    category: 'Фоны',
    url: 'radial-gradient(circle at 20% 20%, #eef2ff 0%, #f8f4fb 45%, #edf6f9 100%)',
  },
  {
    id: 'asset-sapphire-glow',
    name: 'Глубокий сапфир',
    kind: 'gradient',
    category: 'Акценты',
    url: 'linear-gradient(135deg, #1b2756 0%, #2b3f8f 55%, #485ff0 100%)',
  },
  {
    id: 'asset-smoked-glass',
    name: 'Дымчатое стекло',
    kind: 'gradient',
    category: 'Поверхности',
    url: 'linear-gradient(145deg, #2d3442 0%, #1d222d 100%)',
  },
];

interface CoreState {
  draftSnapshot: CoreSnapshot;
  publishedSnapshot: CoreSnapshot | null;
  history: CoreSnapshot[];
  redoStack: CoreSnapshot[];
  releases: ReleaseRecord[];
  assets: MediaAsset[];
  selectedId: string;
  activePageId: string;
  mode: StudioMode;
  viewport: ViewportPreset;
  previewSource: PreviewSource;
  theme: ThemeMode;
  publishPolicy: PublishPolicy;
  lastReport: CompatibilityReport | null;
  toastMessage: string;

  notify: (message: string) => void;
  clearToast: () => void;
  setTheme: (theme: ThemeMode) => void;
  setMode: (mode: StudioMode) => void;
  setViewport: (viewport: ViewportPreset) => void;
  setPreviewSource: (source: PreviewSource) => void;
  setPublishPolicy: (policy: PublishPolicy) => void;
  select: (id: string) => void;
  setActivePage: (pageId: string) => void;

  dispatch: (command: CoreCommand, eventLabel?: string) => boolean;
  undo: () => void;
  redo: () => void;

  renameSelected: (name: string) => void;
  updateProperties: (entityId: string, properties: Record<string, unknown>) => void;
  toggleVisibility: (entityId: string) => void;
  reorderEntity: (entityId: string, direction: 'up' | 'down') => void;
  moveEntity: (entityId: string, parentId: string | null) => void;
  changeEntityType: (entityId: string, targetType: string) => void;
  duplicateEntity: (entityId: string) => void;
  archiveEntity: (entityId: string) => void;
  restoreEntity: (entityId: string) => void;
  deleteEntity: (entityId: string) => void;

  createEntity: (entityType: string, overrideParentId?: string | null, customName?: string) => string | null;
  insertComponent: (componentKey: string, targetParentId?: string | null) => string | null;
  addPage: () => void;

  runCompatibilityCheck: () => CompatibilityReport;
  publishDraft: (label?: string, note?: string, overridePolicy?: PublishPolicy) => { ok: boolean; message: string };
  rollbackToRelease: (releaseId: string) => void;

  addAsset: (asset: Omit<MediaAsset, 'id'>) => void;
  removeAsset: (id: string) => void;
  applyImportedCore: (data: {
    theme: ThemeMode;
    draftSnapshot: CoreSnapshot;
    publishedSnapshot: CoreSnapshot | null;
    releases: ReleaseRecord[];
  }) => void;
}

const initialDraft = createInitialSnapshot();
const initialPublished: CoreSnapshot = {
  ...structuredClone(initialDraft),
  entities: Object.fromEntries(
    Object.entries(structuredClone(initialDraft.entities)).map(([k, v]) => [k, { ...v, status: 'published' as const }]),
  ),
};

const initialRelease: ReleaseRecord = {
  id: 'rel-initial',
  label: 'v1.0 · Стартовый портал',
  note: 'Базовая структура PQnet.win',
  publishedAt: initialDraft.updatedAt,
  revision: 1,
  snapshot: initialPublished,
};

export const useCoreStore = create<CoreState>()(
  persist(
    (set, get) => ({
      draftSnapshot: initialDraft,
      publishedSnapshot: initialPublished,
      history: [],
      redoStack: [],
      releases: [initialRelease],
      assets: DEFAULT_ASSETS,
      selectedId: 'page-home',
      activePageId: 'page-home',
      mode: 'edit',
      viewport: 'desktop',
      previewSource: 'draft',
      theme: 'pearl',
      publishPolicy: 'strict',
      lastReport: null,
      toastMessage: '',

      notify: (message) => set({ toastMessage: message }),
      clearToast: () => set({ toastMessage: '' }),
      setTheme: (theme) => {
        set({ theme });
        emitPlatformEvent('workspace', 'theme.changed', `Активирована тема «${theme === 'pearl' ? 'Светлая перламутровая' : 'Серая стеклянная'}»`, 'info');
      },
      setMode: (mode) => set({ mode }),
      setViewport: (viewport) => set({ viewport }),
      setPreviewSource: (previewSource) => set({ previewSource }),
      setPublishPolicy: (publishPolicy) => {
        set({ publishPolicy });
        emitPlatformEvent(
          'publish',
          'publish.policyChanged',
          `Политика публикации: ${publishPolicy === 'strict' ? 'Строгая (без предупреждений)' : 'С допуском предупреждений'}`,
          'info',
        );
      },

      select: (id) => {
        const entity = get().draftSnapshot.entities[id];
        if (!entity) return;
        const next: Partial<CoreState> = { selectedId: id };
        if (entity.type === 'page') next.activePageId = id;
        else {
          let cursor = entity.parentId;
          while (cursor) {
            const p = get().draftSnapshot.entities[cursor];
            if (p?.type === 'page') {
              next.activePageId = p.id;
              break;
            }
            cursor = p?.parentId ?? null;
          }
        }
        set(next);
      },

      setActivePage: (pageId) => {
        const page = get().draftSnapshot.entities[pageId];
        if (page?.type === 'page') set({ activePageId: pageId, selectedId: pageId });
      },

      dispatch: (command, eventLabel) => {
        const permMap: Record<CoreCommand['type'], Parameters<typeof checkPermission>[0]> = {
          'entity.create': 'entity.create',
          'entity.duplicate': 'entity.create',
          'entity.delete': 'entity.delete',
          'entity.archive': 'entity.archive',
          'entity.restore': 'entity.edit',
          'entity.move': 'entity.move',
          'entity.reorder': 'entity.move',
          'entity.rename': 'entity.edit',
          'entity.update': 'entity.edit',
          'entity.toggleVisibility': 'entity.edit',
          'entity.changeType': 'entity.edit',
        };
        const targetEntityId = 'entityId' in command ? command.entityId : command.entity.id;
        if (!checkPermission(permMap[command.type], eventLabel ?? command.type, { entityId: targetEntityId })) {
          get().notify('Операция заблокирована политикой прав доступа');
          return false;
        }
        try {
          const next = applyCommand(get().draftSnapshot, command);
          set((state) => ({
            history: [...state.history, state.draftSnapshot].slice(-40),
            redoStack: [],
            draftSnapshot: next,
          }));
          if (eventLabel) {
            emitPlatformEvent('structure', command.type, eventLabel, 'info', { entityId: targetEntityId });
          }
          return true;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Ошибка выполнения команды';
          emitPlatformEvent('structure', 'command.error', msg, 'error', { entityId: targetEntityId });
          get().notify(msg);
          return false;
        }
      },

      undo: () => {
        const { history, draftSnapshot, redoStack } = get();
        if (!history.length) return;
        const previous = history[history.length - 1];
        set({
          draftSnapshot: previous,
          history: history.slice(0, -1),
          redoStack: [...redoStack, draftSnapshot].slice(-40),
        });
        emitPlatformEvent('core', 'history.undo', `Откат к ревизии ${previous.revision}`, 'info');
      },

      redo: () => {
        const { redoStack, draftSnapshot, history } = get();
        if (!redoStack.length) return;
        const next = redoStack[redoStack.length - 1];
        set({
          draftSnapshot: next,
          redoStack: redoStack.slice(0, -1),
          history: [...history, draftSnapshot].slice(-40),
        });
        emitPlatformEvent('core', 'history.redo', `Возврат к ревизии ${next.revision}`, 'info');
      },

      renameSelected: (name) => {
        const selected = get().draftSnapshot.entities[get().selectedId];
        if (!selected) return;
        get().dispatch({ type: 'entity.rename', entityId: selected.id, name }, `Переименовано: «${name}»`);
      },

      updateProperties: (entityId, properties) => {
        get().dispatch({ type: 'entity.update', entityId, properties });
      },

      toggleVisibility: (entityId) => {
        const target = get().draftSnapshot.entities[entityId];
        if (!target) return;
        get().dispatch(
          { type: 'entity.toggleVisibility', entityId },
          `${target.visible ? 'Скрыт' : 'Показан'} элемент «${target.name}»`,
        );
      },

      reorderEntity: (entityId, direction) => {
        const target = get().draftSnapshot.entities[entityId];
        if (!target) return;
        get().dispatch(
          { type: 'entity.reorder', entityId, direction },
          `Изменён порядок «${target.name}»`,
        );
      },

      moveEntity: (entityId, parentId) => {
        const target = get().draftSnapshot.entities[entityId];
        const dest = parentId ? get().draftSnapshot.entities[parentId] : null;
        if (!target) return;
        const compat = canAttachChild(dest?.type ?? null, target.type);
        if (!compat.ok) {
          emitPlatformEvent('schema', 'move.rejected', compat.reason ?? 'Несовместимые типы', 'warning', { entityId });
          get().notify(compat.reason ?? 'Недопустимое перемещение');
          return;
        }
        get().dispatch(
          { type: 'entity.move', entityId, parentId },
          `Перемещено: «${target.name}» → ${dest ? dest.name : 'корень'}`,
        );
      },

      changeEntityType: (entityId, targetType) => {
        const { draftSnapshot } = get();
        const target = draftSnapshot.entities[entityId];
        if (!target) return;
        const compat = canChangeEntityType(target, targetType, draftSnapshot);
        if (!compat.ok) {
          emitPlatformEvent('schema', 'typeChange.rejected', compat.reason ?? 'Несовместимая смена типа', 'warning', { entityId });
          get().notify(compat.reason ?? 'Несовместимая смена типа');
          return;
        }
        get().dispatch(
          { type: 'entity.changeType', entityId, targetType },
          `Тип «${target.name}» изменён на ${targetType}`,
        );
      },

      duplicateEntity: (entityId) => {
        const target = get().draftSnapshot.entities[entityId];
        if (!target) return;
        const newId = `${target.type}-${Math.random().toString(36).slice(2, 8)}`;
        if (get().dispatch({ type: 'entity.duplicate', entityId, newId }, `Создана копия «${target.name}»`)) {
          get().select(newId);
        }
      },

      archiveEntity: (entityId) => {
        const target = get().draftSnapshot.entities[entityId];
        if (!target) return;
        get().dispatch({ type: 'entity.archive', entityId }, `Архивирован элемент «${target.name}»`);
      },

      restoreEntity: (entityId) => {
        const target = get().draftSnapshot.entities[entityId];
        if (!target) return;
        get().dispatch({ type: 'entity.restore', entityId }, `Восстановлен из архива «${target.name}»`);
      },

      deleteEntity: (entityId) => {
        const { draftSnapshot } = get();
        const target = draftSnapshot.entities[entityId];
        if (!target) return;
        if (draftSnapshot.rootIds.includes(entityId) && draftSnapshot.rootIds.length === 1) {
          get().notify('Нельзя удалить единственный корневой сайт');
          return;
        }
        const fallback = target.parentId ?? draftSnapshot.rootIds[0];
        if (get().dispatch({ type: 'entity.delete', entityId }, `Удалён элемент «${target.name}»`)) {
          if (fallback) get().select(fallback);
        }
      },

      createEntity: (entityType, overrideParentId, customName) => {
        const { draftSnapshot, selectedId, activePageId } = get();
        const typeDef = useExtensionRegistries.getState().entityTypes.find((t) => t.typeKey === entityType);
        if (!typeDef) {
          get().notify(`Неизвестный тип сущности: ${entityType}`);
          return null;
        }
        if (typeDef.enabled === false) {
          get().notify(`Тип сущности «${typeDef.title}» отключён`);
          return null;
        }

        let parentId: string | null = overrideParentId !== undefined ? overrideParentId : null;
        if (overrideParentId === undefined) {
          const selected = draftSnapshot.entities[selectedId];
          if (selected && canAttachChild(selected.type, entityType).ok) {
            parentId = selected.id;
          } else {
            const activePage = draftSnapshot.entities[activePageId];
            if (activePage && canAttachChild(activePage.type, entityType).ok) {
              parentId = activePage.id;
            } else {
              const compatible = Object.values(draftSnapshot.entities).find((candidate) =>
                canAttachChild(candidate.type, entityType).ok,
              );
              parentId = compatible ? compatible.id : typeDef.canBeRoot ? null : draftSnapshot.rootIds[0] ?? null;
            }
          }
        }

        const parent = parentId ? draftSnapshot.entities[parentId] : null;
        const compat = canAttachChild(parent?.type ?? null, entityType);
        if (!compat.ok) {
          emitPlatformEvent('schema', 'create.rejected', compat.reason ?? 'Несовместимая вложенность', 'warning');
          get().notify(compat.reason ?? 'Недопустимая вложенность');
          return null;
        }

        const id = `${entityType}-${Math.random().toString(36).slice(2, 8)}`;
        const defaultProps: Record<string, unknown> = {};
        for (const field of typeDef.fields) {
          if (field.defaultValue !== undefined) defaultProps[field.key] = field.defaultValue;
        }
        if (entityType === 'page' && (!defaultProps.path || defaultProps.path === '/')) {
          defaultProps.path = `/${id}`;
        }

        const entity: Entity = {
          id,
          type: entityType,
          name: customName?.trim() || `${typeDef.title} ${Object.keys(draftSnapshot.entities).length + 1}`,
          parentId,
          childIds: [],
          properties: defaultProps,
          visible: true,
          status: 'draft',
          version: 1,
        };

        if (get().dispatch({ type: 'entity.create', entity }, `Создан объект: ${entity.name} (${typeDef.title})`)) {
          get().select(id);
          return id;
        }
        return null;
      },

      insertComponent: (componentKey, targetParentId) => {
        const comp = useExtensionRegistries.getState().components.find((item) => item.componentKey === componentKey);
        if (!comp) return null;
        if (comp.enabled === false) {
          get().notify(`Компонент «${comp.title}» отключён в реестре`);
          return null;
        }
        const { draftSnapshot, selectedId, activePageId } = get();

        let parentId: string | null = targetParentId ?? null;
        if (!parentId) {
          const sel = draftSnapshot.entities[selectedId];
          if (sel && canAttachChild(sel.type, comp.entityType).ok) {
            parentId = sel.id;
          } else {
            const page = draftSnapshot.entities[activePageId];
            if (page && canAttachChild(page.type, comp.entityType).ok) {
              parentId = page.id;
            } else {
              const fallback = Object.values(draftSnapshot.entities).find((e) => canAttachChild(e.type, comp.entityType).ok);
              parentId = fallback?.id ?? null;
            }
          }
        }

        const parent = parentId ? draftSnapshot.entities[parentId] : null;
        const compat = canAttachChild(parent?.type ?? null, comp.entityType);
        if (!compat.ok) {
          get().notify(compat.reason ?? 'Компонент несовместим с выбранным контейнером');
          return null;
        }

        const id = `${comp.entityType}-${Math.random().toString(36).slice(2, 8)}`;
        const entity: Entity = {
          id,
          type: comp.entityType,
          name: comp.defaultName,
          parentId,
          childIds: [],
          properties: { ...comp.defaultProperties, componentKey: comp.componentKey },
          visible: true,
          status: 'draft',
          version: 1,
        };
        if (get().dispatch({ type: 'entity.create', entity }, `Добавлен компонент «${comp.title}»`)) {
          get().select(id);
          return id;
        }
        return null;
      },

      addPage: () => {
        get().createEntity('page', undefined, 'Новая страница');
      },

      runCompatibilityCheck: () => {
        const report = validateSnapshot(get().draftSnapshot);
        set({ lastReport: report });
        emitPlatformEvent(
          'schema',
          'validation.completed',
          report.valid
            ? `Проверка пройдена: ошибок нет (${report.warnings.length} предупреждений)`
            : `Обнаружено ошибок совместимости: ${report.errors.length}`,
          report.valid ? (report.warnings.length ? 'warning' : 'success') : 'error',
        );
        return report;
      },

      publishDraft: (label, note, overridePolicy) => {
        if (!checkPermission('publish.release', 'Публикация версии', { auditSuccess: true })) {
          return { ok: false, message: 'У вашей роли нет прав на публикацию' };
        }
        const policy = overridePolicy ?? get().publishPolicy;
        const report = get().runCompatibilityCheck();

        if (!report.valid) {
          const msg = `Публикация заблокирована: ${report.errors[0]?.message ?? 'ошибка схемы'}`;
          emitPlatformEvent('publish', 'publish.blocked', msg, 'error', { entityId: report.errors[0]?.entityId });
          get().notify(msg);
          return { ok: false, message: msg };
        }

        if (policy === 'strict' && report.warnings.length > 0) {
          const msg = `Строгая политика блокирует публикацию (${report.warnings.length} предупрежд.): ${report.warnings[0]?.message}`;
          emitPlatformEvent('publish', 'publish.blockedByPolicy', msg, 'warning', { entityId: report.warnings[0]?.entityId });
          get().notify(msg);
          return { ok: false, message: msg };
        }

        const { draftSnapshot, releases } = get();
        const published: CoreSnapshot = {
          ...structuredClone(draftSnapshot),
          entities: Object.fromEntries(
            Object.entries(structuredClone(draftSnapshot.entities)).map(([id, entity]) => [
              id,
              {
                ...entity,
                status: entity.status === 'archived' ? ('archived' as const) : ('published' as const),
              },
            ]),
          ),
          updatedAt: new Date().toISOString(),
        };
        const releaseNumber = releases.length + 1;
        const release: ReleaseRecord = {
          id: `rel-${Date.now().toString(36)}`,
          label: label?.trim() || `v1.${releaseNumber - 1} · Ревизия ${draftSnapshot.revision}`,
          note: note?.trim() || 'Публикация из PQnet Studio',
          publishedAt: published.updatedAt,
          revision: draftSnapshot.revision,
          snapshot: published,
        };
        set({
          publishedSnapshot: published,
          draftSnapshot: { ...structuredClone(published), updatedAt: published.updatedAt },
          releases: [release, ...releases].slice(0, 25),
        });
        emitPlatformEvent('publish', 'publish.succeeded', `Опубликован релиз «${release.label}»`, 'success');
        get().notify(`Опубликовано: ${release.label}`);
        return { ok: true, message: `Опубликовано: ${release.label}` };
      },

      rollbackToRelease: (releaseId) => {
        if (!checkPermission('version.rollback', 'Откат версии', { auditSuccess: true })) {
          get().notify('Недостаточно прав для отката версии');
          return;
        }
        const release = get().releases.find((item) => item.id === releaseId);
        if (!release) return;
        const restored: CoreSnapshot = {
          ...structuredClone(release.snapshot),
          revision: get().draftSnapshot.revision + 1,
          updatedAt: new Date().toISOString(),
        };
        set((state) => ({
          history: [...state.history, state.draftSnapshot].slice(-40),
          redoStack: [],
          draftSnapshot: restored,
          selectedId: restored.rootIds[0] ?? 'site-main',
        }));
        emitPlatformEvent('publish', 'version.rollback', `Черновик восстановлен из релиза «${release.label}»`, 'warning');
        get().notify(`Восстановлена версия: ${release.label}`);
      },

      addAsset: (asset) => {
        if (!checkPermission('entity.edit', 'Добавление медиа-ресурса')) return;
        const id = `asset-${Math.random().toString(36).slice(2, 8)}`;
        set((state) => ({ assets: [{ id, ...asset }, ...state.assets] }));
        emitPlatformEvent('core', 'asset.added', `Добавлен медиа-ресурс «${asset.name}»`, 'success');
      },

      removeAsset: (id) => {
        if (!checkPermission('entity.delete', 'Удаление медиа-ресурса')) return;
        set((state) => ({ assets: state.assets.filter((item) => item.id !== id) }));
      },

      applyImportedCore: ({ theme, draftSnapshot, publishedSnapshot, releases }) => {
        set({
          theme,
          draftSnapshot,
          publishedSnapshot,
          releases,
          history: [],
          redoStack: [],
          selectedId: draftSnapshot.rootIds[0] ?? Object.keys(draftSnapshot.entities)[0] ?? 'site-main',
          activePageId:
            Object.values(draftSnapshot.entities).find((e) => e.type === 'page')?.id ?? 'page-home',
        });
      },
    }),
    {
      name: 'pqnet-core-store-v2',
      storage: createJSONStorage(() => localStorage),
      version: 3,
      partialize: (state) => ({
        draftSnapshot: state.draftSnapshot,
        publishedSnapshot: state.publishedSnapshot,
        releases: state.releases,
        assets: state.assets,
        selectedId: state.selectedId,
        activePageId: state.activePageId,
        theme: state.theme,
        publishPolicy: state.publishPolicy,
      }),
      migrate: (persisted) => {
        const data = persisted as Partial<CoreState> | undefined;
        if (!data) return undefined as never;
        const migratedDraft = migrateSnapshotIfNeeded(data.draftSnapshot) ?? initialDraft;
        const migratedPublished = migrateSnapshotIfNeeded(data.publishedSnapshot) ?? initialPublished;
        return {
          ...data,
          draftSnapshot: migratedDraft,
          publishedSnapshot: migratedPublished,
          publishPolicy: data.publishPolicy ?? 'strict',
        };
      },
    },
  ),
);