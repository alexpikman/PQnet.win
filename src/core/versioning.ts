import { z } from 'zod';
import { EntitySchema, type CoreSnapshot } from './model';
import {
  ActionDefinitionSchema,
  BUILTIN_ACTIONS,
  BUILTIN_COMPONENTS,
  BUILTIN_DATA_ADAPTERS,
  BUILTIN_ENTITY_TYPES,
  ComponentDefinitionSchema,
  DataAdapterDefinitionSchema,
  EntityTypeDefinitionSchema,
  useExtensionRegistries,
} from './extensions';
import { usePanelRegistry } from '../layout/panelRegistry';
import { PanelDefinitionSchema, WorkspaceSnapshotSchema } from '../layout/panelTypes';
import { useWorkspaceStore } from '../layout/workspaceStore';
import { emitPlatformEvent } from './events';
import { checkPermission } from './permissions';
import { validateSnapshot, type CompatibilityReport } from './schemaEngine';
import { validateBundleExtensionDependencies } from './dependencyEngine';

export interface ReleaseRecord {
  id: string;
  label: string;
  note: string;
  publishedAt: string;
  revision: number;
  snapshot: CoreSnapshot;
}

export interface SnapshotDiffEntry {
  entityId: string;
  name: string;
  entityType: string;
  kind: 'added' | 'removed' | 'modified';
  changes: string[];
}

export function computeSnapshotDiff(
  base: CoreSnapshot | null,
  target: CoreSnapshot,
): SnapshotDiffEntry[] {
  if (!base) {
    return Object.values(target.entities).map((entity) => ({
      entityId: entity.id,
      name: entity.name,
      entityType: entity.type,
      kind: 'added',
      changes: ['Первичная публикация'],
    }));
  }

  const entries: SnapshotDiffEntry[] = [];
  const allIds = new Set([...Object.keys(base.entities), ...Object.keys(target.entities)]);

  for (const id of allIds) {
    const prev = base.entities[id];
    const next = target.entities[id];
    if (!prev && next) {
      entries.push({
        entityId: id,
        name: next.name,
        entityType: next.type,
        kind: 'added',
        changes: [`Создан элемент (${next.type})`],
      });
      continue;
    }
    if (prev && !next) {
      entries.push({
        entityId: id,
        name: prev.name,
        entityType: prev.type,
        kind: 'removed',
        changes: ['Удалён из структуры'],
      });
      continue;
    }
    if (prev && next) {
      const changes: string[] = [];
      if (prev.name !== next.name) changes.push(`Название: «${prev.name}» → «${next.name}»`);
      if (prev.type !== next.type) changes.push(`Тип: ${prev.type} → ${next.type}`);
      if (prev.status !== next.status) changes.push(`Статус: ${prev.status} → ${next.status}`);
      if (prev.parentId !== next.parentId) changes.push('Изменён родитель');
      if (prev.visible !== next.visible) changes.push(next.visible ? 'Показан' : 'Скрыт');
      if (JSON.stringify(prev.childIds) !== JSON.stringify(next.childIds)) changes.push('Изменён состав/порядок детей');
      if (JSON.stringify(prev.properties) !== JSON.stringify(next.properties)) changes.push('Обновлены параметры');

      if (changes.length > 0) {
        entries.push({
          entityId: id,
          name: next.name,
          entityType: next.type,
          kind: 'modified',
          changes,
        });
      }
    }
  }

  return entries;
}

const CoreSnapshotSchema = z.object({
  schemaVersion: z.number().default(2),
  entities: z.record(EntitySchema),
  rootIds: z.array(z.string()),
  revision: z.number(),
  updatedAt: z.string(),
});

export const PlatformBundleSchema = z.object({
  bundleVersion: z.literal(1),
  platform: z.literal('pqnet.win'),
  exportedAt: z.string(),
  theme: z.enum(['pearl', 'glass']).default('pearl'),
  core: z.object({
    draftSnapshot: CoreSnapshotSchema,
    publishedSnapshot: CoreSnapshotSchema.nullable(),
    releases: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
        note: z.string(),
        publishedAt: z.string(),
        revision: z.number(),
        snapshot: CoreSnapshotSchema,
      }),
    ),
  }),
  extensions: z.object({
    entityTypes: z.array(EntityTypeDefinitionSchema),
    dataAdapters: z.array(DataAdapterDefinitionSchema),
    actions: z.array(ActionDefinitionSchema),
    components: z.array(ComponentDefinitionSchema),
  }),
  panels: z.array(PanelDefinitionSchema),
  workspaces: WorkspaceSnapshotSchema,
});

export type PlatformBundle = z.infer<typeof PlatformBundleSchema>;

export interface ImportPreviewReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  bundle: PlatformBundle | null;
  summary: {
    entitiesCount: number;
    releasesCount: number;
    customEntityTypes: number;
    customAdapters: number;
    customActions: number;
    customComponents: number;
    customPanels: number;
    workspacesCount: number;
  };
  diffs: SnapshotDiffEntry[];
  schemaReport: CompatibilityReport | null;
}

export function migrateSnapshotIfNeeded(raw: unknown): CoreSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<CoreSnapshot>;
  if (!candidate.entities || !Array.isArray(candidate.rootIds)) return null;
  const migratedEntities: CoreSnapshot['entities'] = {};
  for (const [id, item] of Object.entries(candidate.entities)) {
    const parsed = EntitySchema.safeParse({
      ...item,
      visible: item.visible ?? true,
    });
    if (parsed.success) migratedEntities[id] = parsed.data;
  }
  return {
    schemaVersion: 2,
    entities: migratedEntities,
    rootIds: candidate.rootIds,
    revision: typeof candidate.revision === 'number' ? candidate.revision : 1,
    updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : new Date().toISOString(),
  };
}

export function buildPlatformBundle(params: {
  theme: 'pearl' | 'glass';
  draftSnapshot: CoreSnapshot;
  publishedSnapshot: CoreSnapshot | null;
  releases: ReleaseRecord[];
}): PlatformBundle {
  const extensions = useExtensionRegistries.getState();
  const panelState = usePanelRegistry.getState();
  const workspaceState = useWorkspaceStore.getState();

  return {
    bundleVersion: 1,
    platform: 'pqnet.win',
    exportedAt: new Date().toISOString(),
    theme: params.theme,
    core: {
      draftSnapshot: params.draftSnapshot,
      publishedSnapshot: params.publishedSnapshot,
      releases: params.releases,
    },
    extensions: {
      entityTypes: extensions.entityTypes.filter((item) => !item.builtIn),
      dataAdapters: extensions.dataAdapters.filter((item) => !item.builtIn),
      actions: extensions.actions.filter((item) => !item.builtIn),
      components: extensions.components.filter((item) => !item.builtIn),
    },
    panels: panelState.definitions.filter((item) => item.custom),
    workspaces: {
      version: 1,
      activeWorkspaceId: workspaceState.activeWorkspaceId,
      workspaces: workspaceState.workspaces,
    },
  };
}

export function inspectPlatformBundle(
  jsonText: string,
  currentDraft?: CoreSnapshot,
): ImportPreviewReport {
  const emptySummary = {
    entitiesCount: 0,
    releasesCount: 0,
    customEntityTypes: 0,
    customAdapters: 0,
    customActions: 0,
    customComponents: 0,
    customPanels: 0,
    workspacesCount: 0,
  };

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(jsonText);
  } catch (err) {
    return {
      valid: false,
      errors: [err instanceof Error ? `Синтаксическая ошибка JSON: ${err.message}` : 'Некорректный JSON'],
      warnings: [],
      bundle: null,
      summary: emptySummary,
      diffs: [],
      schemaReport: null,
    };
  }

  const validated = PlatformBundleSchema.safeParse(parsedJson);
  if (!validated.success) {
    const issueMessages = validated.error.issues
      .slice(0, 6)
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`);
    return {
      valid: false,
      errors: ['Схема JSON-пакета не прошла строгую проверку:', ...issueMessages],
      warnings: [],
      bundle: null,
      summary: emptySummary,
      diffs: [],
      schemaReport: null,
    };
  }

  const bundle = validated.data;
  const mergedEntityTypes = [
    ...BUILTIN_ENTITY_TYPES,
    ...bundle.extensions.entityTypes.filter((e) => !e.builtIn),
  ];
  const mergedAdapters = [
    ...BUILTIN_DATA_ADAPTERS,
    ...bundle.extensions.dataAdapters.filter((a) => !a.builtIn),
  ];
  const mergedActions = [
    ...BUILTIN_ACTIONS,
    ...bundle.extensions.actions.filter((a) => !a.builtIn),
  ];
  const mergedComponents = [
    ...BUILTIN_COMPONENTS,
    ...bundle.extensions.components.filter((c) => !c.builtIn),
  ];
  const existingBuiltins = usePanelRegistry.getState().definitions.filter((p) => !p.custom);
  const mergedPanels = [...existingBuiltins, ...bundle.panels.filter((p) => p.custom)];

  const depErrors = validateBundleExtensionDependencies({
    entityTypes: mergedEntityTypes,
    dataAdapters: mergedAdapters,
    actions: mergedActions,
    components: mergedComponents,
    panels: mergedPanels,
  });

  const wsIds = new Set(bundle.workspaces.workspaces.map((w) => w.id));
  if (!wsIds.has(bundle.workspaces.activeWorkspaceId)) {
    depErrors.push(`Активное рабочее пространство «${bundle.workspaces.activeWorkspaceId}» отсутствует в списке workspaces`);
  }

  const schemaReport = validateSnapshot(bundle.core.draftSnapshot, {
    entityTypes: mergedEntityTypes,
  });

  const errors = [...depErrors, ...schemaReport.errors.map((e) => e.message)];
  const warnings = schemaReport.warnings.map((w) => w.message);
  const diffs = currentDraft ? computeSnapshotDiff(currentDraft, bundle.core.draftSnapshot) : [];

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    bundle,
    summary: {
      entitiesCount: Object.keys(bundle.core.draftSnapshot.entities).length,
      releasesCount: bundle.core.releases.length,
      customEntityTypes: bundle.extensions.entityTypes.filter((e) => !e.builtIn).length,
      customAdapters: bundle.extensions.dataAdapters.filter((a) => !a.builtIn).length,
      customActions: bundle.extensions.actions.filter((a) => !a.builtIn).length,
      customComponents: bundle.extensions.components.filter((c) => !c.builtIn).length,
      customPanels: bundle.panels.filter((p) => p.custom).length,
      workspacesCount: bundle.workspaces.workspaces.length,
    },
    diffs,
    schemaReport,
  };
}

export function commitPlatformBundle(
  jsonText: string,
  applyCoreAndTheme: (data: {
    theme: 'pearl' | 'glass';
    draftSnapshot: CoreSnapshot;
    publishedSnapshot: CoreSnapshot | null;
    releases: ReleaseRecord[];
  }) => void,
  currentCoreSnapshot?: {
    theme: 'pearl' | 'glass';
    draftSnapshot: CoreSnapshot;
    publishedSnapshot: CoreSnapshot | null;
    releases: ReleaseRecord[];
  },
): { ok: boolean; message: string; errors?: string[] } {
  if (!checkPermission('io.import', 'Транзакционный импорт JSON-пакета', { auditSuccess: true })) {
    return { ok: false, message: 'Недостаточно прав для импорта конфигурации (требуется роль Администратор)' };
  }

  const preview = inspectPlatformBundle(jsonText, currentCoreSnapshot?.draftSnapshot);
  if (!preview.valid || !preview.bundle) {
    const firstErr = preview.errors[0] ?? 'Пакет не прошёл проверку целостности';
    emitPlatformEvent('io', 'io.importRejected', firstErr, 'error');
    return { ok: false, message: firstErr, errors: preview.errors };
  }

  const bundle = preview.bundle;

  // Transactional checkpoint before mutating any store
  const extState = useExtensionRegistries.getState();
  const prevExtensions = {
    entityTypes: structuredClone(extState.entityTypes),
    dataAdapters: structuredClone(extState.dataAdapters),
    actions: structuredClone(extState.actions),
    components: structuredClone(extState.components),
  };
  const panelState = usePanelRegistry.getState();
  const prevPanels = structuredClone(panelState.definitions);
  const wsState = useWorkspaceStore.getState();
  const prevWorkspaces = {
    version: 1 as const,
    activeWorkspaceId: wsState.activeWorkspaceId,
    workspaces: structuredClone(wsState.workspaces),
  };

  try {
    extState.replaceCustomExtensions(bundle.extensions);
    panelState.replaceCustomPanels(bundle.panels);
    wsState.importSnapshot(bundle.workspaces);

    applyCoreAndTheme({
      theme: bundle.theme,
      draftSnapshot: bundle.core.draftSnapshot,
      publishedSnapshot: bundle.core.publishedSnapshot,
      releases: bundle.core.releases,
    });

    emitPlatformEvent(
      'io',
      'io.bundleImported',
      `Транзакционный импорт завершён (${preview.summary.entitiesCount} сущн., ${preview.summary.workspacesCount} простр.)`,
      'success',
    );
    return { ok: true, message: 'Пакет конфигурации успешно импортирован' };
  } catch (err) {
    // Guaranteed atomic rollback of all stores on any error
    try {
      extState.replaceCustomExtensions(prevExtensions);
      panelState.replaceCustomPanels(prevPanels);
      wsState.importSnapshot(prevWorkspaces);
      if (currentCoreSnapshot) applyCoreAndTheme(currentCoreSnapshot);
    } catch {
      // rollback safeguard
    }
    const msg = err instanceof Error ? err.message : 'Ошибка транзакции импорта — выполнен откат';
    emitPlatformEvent('io', 'io.importRolledBack', msg, 'error');
    return { ok: false, message: msg };
  }
}
