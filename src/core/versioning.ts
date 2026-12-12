import { z } from 'zod';
import { EntitySchema, type CoreSnapshot } from './model';
import { useExtensionRegistries } from './extensions';
import { usePanelRegistry } from '../layout/panelRegistry';
import { useWorkspaceStore } from '../layout/workspaceStore';
import { emitPlatformEvent } from './events';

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
    entityTypes: z.array(z.any()),
    dataAdapters: z.array(z.any()),
    actions: z.array(z.any()),
    components: z.array(z.any()),
  }),
  panels: z.array(z.any()),
  workspaces: z.object({
    version: z.literal(1),
    activeWorkspaceId: z.string(),
    workspaces: z.array(z.any()),
  }),
});

export type PlatformBundle = z.infer<typeof PlatformBundleSchema>;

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

export function parseAndApplyPlatformBundle(
  jsonText: string,
  applyCoreAndTheme: (data: {
    theme: 'pearl' | 'glass';
    draftSnapshot: CoreSnapshot;
    publishedSnapshot: CoreSnapshot | null;
    releases: ReleaseRecord[];
  }) => void,
): { ok: boolean; message: string } {
  try {
    const parsedJson = JSON.parse(jsonText);
    const validated = PlatformBundleSchema.safeParse(parsedJson);
    if (!validated.success) {
      return { ok: false, message: 'Некорректная структура JSON-пакета PQnet' };
    }
    const bundle = validated.data;
    useExtensionRegistries.getState().replaceCustomExtensions(bundle.extensions);
    usePanelRegistry.getState().replaceCustomPanels(bundle.panels);
    useWorkspaceStore.getState().importSnapshot(bundle.workspaces);

    applyCoreAndTheme({
      theme: bundle.theme,
      draftSnapshot: bundle.core.draftSnapshot,
      publishedSnapshot: bundle.core.publishedSnapshot,
      releases: bundle.core.releases,
    });

    emitPlatformEvent('io', 'io.bundleImported', 'Конфигурация платформы импортирована из JSON-пакета', 'success');
    return { ok: true, message: 'Пакет конфигурации успешно импортирован' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Ошибка разбора JSON';
    emitPlatformEvent('io', 'io.importFailed', msg, 'error');
    return { ok: false, message: msg };
  }
}
