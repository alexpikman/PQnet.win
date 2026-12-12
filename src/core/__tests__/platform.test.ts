import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
});

import { useEventStore } from '../events';
import {
  BUILTIN_ACTIONS,
  BUILTIN_COMPONENTS,
  BUILTIN_DATA_ADAPTERS,
  BUILTIN_ENTITY_TYPES,
  useExtensionRegistries,
} from '../extensions';
import { createInitialSnapshot } from '../model';
import { checkPermission, usePermissionStore } from '../permissions';
import { canAttachChild, validateSnapshot } from '../schemaEngine';
import { useCoreStore } from '../store';
import { buildPlatformBundle, commitPlatformBundle, inspectPlatformBundle } from '../versioning';
import { canRemoveExtension } from '../dependencyEngine';
import { executePlatformAction, resolveDataAdapter } from '../runtimeEngines';
import { registerActionHandler, registerDataAdapterProvider } from '../../runtime/providers';
import { usePanelRegistry } from '../../layout/panelRegistry';
import { useWorkspaceStore } from '../../layout/workspaceStore';

function resetAllStores() {
  localStorage.clear();
  usePermissionStore.setState({
    actor: { actorId: 'usr-test-admin', actorName: 'Тест Админ' },
    role: 'admin',
  });
  useEventStore.setState({ events: [] });
  useExtensionRegistries.setState({
    entityTypes: [...BUILTIN_ENTITY_TYPES],
    dataAdapters: [...BUILTIN_DATA_ADAPTERS],
    actions: [...BUILTIN_ACTIONS],
    components: [...BUILTIN_COMPONENTS],
  });
  usePanelRegistry.getState().replaceCustomPanels([]);
  useWorkspaceStore.getState().setActiveWorkspace('workspace-default');
  useWorkspaceStore.getState().resetWorkspace('workspace-default');

  const freshDraft = createInitialSnapshot();
  useCoreStore.setState({
    draftSnapshot: freshDraft,
    publishedSnapshot: null,
    history: [],
    redoStack: [],
    releases: [],
    selectedId: 'page-home',
    activePageId: 'page-home',
    publishPolicy: 'strict',
    lastReport: null,
    toastMessage: '',
  });
}

describe('PQnet Core Hardening & Universal Runtime', () => {
  beforeEach(() => {
    resetAllStores();
  });

  it('1. Publish Gate: blocks unfilled required fields and duplicate page URL paths as errors', () => {
    const core = useCoreStore.getState();

    // Create a block and clear its required title
    const blockId = core.createEntity('block', 'page-home', 'Тестовый блок');
    expect(blockId).toBeTruthy();
    core.updateProperties(blockId!, { title: '' });

    // Create a second page with duplicate path "/"
    const dupPageId = core.createEntity('page', 'site-main', 'Дубль главной');
    expect(dupPageId).toBeTruthy();
    core.updateProperties(dupPageId!, { path: '/' });

    const report = useCoreStore.getState().runCompatibilityCheck();
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.code === 'REQUIRED_FIELD_EMPTY' && e.entityId === blockId)).toBe(true);
    expect(report.errors.some((e) => e.code === 'DUPLICATE_PATH' && e.entityId === dupPageId)).toBe(true);

    // Even allow-warnings policy MUST block errors
    const publishStrict = useCoreStore.getState().publishDraft('v-err-strict', '', 'strict');
    expect(publishStrict.ok).toBe(false);

    const publishWithWarnings = useCoreStore.getState().publishDraft('v-err-warn', '', 'allow-warnings');
    expect(publishWithWarnings.ok).toBe(false);
  });

  it('2. Publish Gate Policy: warnings block strict publish and pass under allow-warnings', () => {
    const core = useCoreStore.getState();
    // Point button-start to a non-existent entity to produce a BROKEN_TARGET_REF warning
    core.updateProperties('button-start', { targetEntityId: 'missing-page-id' });

    const report = useCoreStore.getState().runCompatibilityCheck();
    expect(report.valid).toBe(true);
    expect(report.warnings.some((w) => w.code === 'BROKEN_TARGET_REF')).toBe(true);
    expect(report.canPublishStrict).toBe(false);
    expect(report.canPublishWithWarnings).toBe(true);

    const strictAttempt = useCoreStore.getState().publishDraft('Strict Attempt', '', 'strict');
    expect(strictAttempt.ok).toBe(false);

    const warnAttempt = useCoreStore.getState().publishDraft('Warn Attempt', '', 'allow-warnings');
    expect(warnAttempt.ok).toBe(true);
  });

  it('3. Draft / Published / Archived lifecycle reverts published entities to draft on edit', () => {
    const pub = useCoreStore.getState().publishDraft('Release 1.0');
    expect(pub.ok).toBe(true);
    expect(useCoreStore.getState().draftSnapshot.entities['page-home'].status).toBe('published');

    // Editing a published entity must revert its status back to 'draft'
    useCoreStore.getState().select('page-home');
    useCoreStore.getState().renameSelected('Главная (обновлена)');
    expect(useCoreStore.getState().draftSnapshot.entities['page-home'].status).toBe('draft');

    // Archive and restore
    useCoreStore.getState().archiveEntity('block-features');
    expect(useCoreStore.getState().draftSnapshot.entities['block-features'].status).toBe('archived');
    expect(useCoreStore.getState().draftSnapshot.entities['block-features'].visible).toBe(false);

    // Publishing preserves archived status for archived entity
    const pub2 = useCoreStore.getState().publishDraft('Release 1.1');
    expect(pub2.ok).toBe(true);
    expect(useCoreStore.getState().draftSnapshot.entities['block-features'].status).toBe('archived');

    // Restore brings it back to draft & visible
    useCoreStore.getState().restoreEntity('block-features');
    expect(useCoreStore.getState().draftSnapshot.entities['block-features'].status).toBe('draft');
    expect(useCoreStore.getState().draftSnapshot.entities['block-features'].visible).toBe(true);
  });

  it('4. Strict Nesting Rules: empty allowedChildren strictly forbids children unless childrenPolicy is any', () => {
    expect(canAttachChild('button', 'block').ok).toBe(false);
    expect(canAttachChild('link', 'button').ok).toBe(false);
    expect(canAttachChild('page', 'block').ok).toBe(true);

    useExtensionRegistries.getState().registerEntityType({
      id: 'entity-container',
      extensionType: 'entity',
      typeKey: 'container',
      title: 'Универсальный контейнер',
      description: 'Разрешает любые дочерние сущности',
      icon: 'layers',
      version: '1.0.0',
      enabled: true,
      allowedParents: ['page'],
      allowedChildren: [],
      childrenPolicy: 'any',
      convertibleTo: [],
      fields: [],
    });

    expect(canAttachChild('container', 'block').ok).toBe(true);
  });

  it('5. Transactional JSON Import: validates strict Zod schemas, dependency integrity, permissions, and rolls back on failure', () => {
    const coreState = useCoreStore.getState();
    const validBundle = buildPlatformBundle({
      theme: coreState.theme,
      draftSnapshot: coreState.draftSnapshot,
      publishedSnapshot: coreState.publishedSnapshot,
      releases: coreState.releases,
    });

    // Reject malformed schema (invalid theme enum + invalid custom panel)
    const badSchemaPayload = JSON.stringify({
      ...validBundle,
      theme: 'neon-broken',
    });
    expect(inspectPlatformBundle(badSchemaPayload).valid).toBe(false);

    // Reject broken extension dependency (panel referencing missing dataSource)
    const brokenDepBundle = structuredClone(validBundle);
    brokenDepBundle.panels.push({
      type: 'broken-panel',
      title: 'Сломанная панель',
      description: 'Test',
      icon: 'layers',
      category: 'Test',
      version: '1.0.0',
      custom: true,
      dataSource: 'nonexistent.adapter',
      display: 'list',
      defaultSize: { width: 280, height: 320 },
      minSize: { width: 180, height: 120 },
      singleton: false,
      capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true },
      placement: {
        allowedDocks: ['right'],
        singleton: false,
        movable: true,
        resizable: true,
        collapsible: true,
        closable: true,
        groupable: true,
      },
    });
    const depReport = inspectPlatformBundle(JSON.stringify(brokenDepBundle));
    expect(depReport.valid).toBe(false);
    expect(depReport.errors.some((e) => e.includes('nonexistent.adapter'))).toBe(true);

    // Permission check: editor cannot import
    usePermissionStore.getState().setRole('editor');
    const deniedCommit = commitPlatformBundle(JSON.stringify(validBundle), () => undefined);
    expect(deniedCommit.ok).toBe(false);

    // Transactional rollback on mid-commit exception
    usePermissionStore.getState().setRole('admin');
    const nextBundle = structuredClone(validBundle);
    nextBundle.extensions.dataAdapters.push({
      id: 'custom.temp.adapter',
      extensionType: 'data-adapter',
      title: 'Временный адаптер',
      description: 'Должен откатиться',
      version: '1.0.0',
      enabled: true,
      sourceKind: 'entities',
      filters: [],
    });

    const rollbackResult = commitPlatformBundle(
      JSON.stringify(nextBundle),
      () => {
        throw new Error('Simulated core failure');
      },
      {
        theme: coreState.theme,
        draftSnapshot: coreState.draftSnapshot,
        publishedSnapshot: coreState.publishedSnapshot,
        releases: coreState.releases,
      },
    );
    expect(rollbackResult.ok).toBe(false);
    expect(useExtensionRegistries.getState().dataAdapters.some((a) => a.id === 'custom.temp.adapter')).toBe(false);

    // Successful commit
    const okResult = commitPlatformBundle(JSON.stringify(nextBundle), (data) =>
      useCoreStore.getState().applyImportedCore(data),
    );
    expect(okResult.ok).toBe(true);
    expect(useExtensionRegistries.getState().dataAdapters.some((a) => a.id === 'custom.temp.adapter')).toBe(true);
  });

  it('6. Dependency Engine & Plugin Lifecycle: blocks deleting in-use extensions and enforces disabled state', () => {
    const ext = useExtensionRegistries.getState();
    ext.registerEntityType({
      id: 'entity-faq-card',
      extensionType: 'entity',
      typeKey: 'faq-card',
      title: 'FAQ Карточка',
      description: 'Пользовательский тип для вопросов',
      icon: 'blocks',
      version: '1.0.0',
      enabled: true,
      allowedParents: ['page', 'section'],
      allowedChildren: [],
      childrenPolicy: 'restricted',
      convertibleTo: [],
      fields: [{ key: 'question', label: 'Вопрос', type: 'text', required: true }],
    });

    const cardId = useCoreStore.getState().createEntity('faq-card', 'page-home', 'Вопрос про ядро');
    expect(cardId).toBeTruthy();

    // Cannot delete entity type while an entity uses it
    const removeBlocked = canRemoveExtension('entity', 'faq-card');
    expect(removeBlocked.ok).toBe(false);
    expect(removeBlocked.dependents.some((d) => d.kind === 'entity' && d.id === cardId)).toBe(true);

    // Disabling extension blocks creating new instances and triggers schema error on active instances
    useExtensionRegistries.getState().toggleEntityTypeEnabled('faq-card');
    expect(canAttachChild('page', 'faq-card').ok).toBe(false);
    expect(useCoreStore.getState().createEntity('faq-card', 'page-home', 'Второй вопрос')).toBeNull();
    const validation = validateSnapshot(useCoreStore.getState().draftSnapshot);
    expect(validation.errors.some((e) => e.code === 'DISABLED_ENTITY_TYPE')).toBe(true);

    // Delete entity -> now type removal is allowed
    useCoreStore.getState().deleteEntity(cardId!);
    expect(canRemoveExtension('entity', 'faq-card').ok).toBe(true);
  });

  it('7. Pluggable Runtime Providers & Action Handlers execute without hardcoded core switch branches', () => {
    registerDataAdapterProvider('custom-telemetry', () => [
      { id: 'rec-1', name: 'Пульс ядра', detail: 'OK · 100%' },
    ]);

    useExtensionRegistries.getState().registerDataAdapter({
      id: 'custom.metrics',
      extensionType: 'data-adapter',
      title: 'Метрики плагина',
      description: 'Использует внешний DataAdapterProvider',
      version: '1.0.0',
      enabled: true,
      sourceKind: 'custom-telemetry',
      filters: [],
      defaultLimit: 10,
    });

    const resolved = resolveDataAdapter('custom.metrics');
    expect(resolved.error).toBeUndefined();
    expect(resolved.records).toHaveLength(1);
    expect(resolved.records[0].name).toBe('Пульс ядра');

    // Disabled adapter returns error
    useExtensionRegistries.getState().toggleDataAdapterEnabled('custom.metrics');
    expect(resolveDataAdapter('custom.metrics').error).toBeTruthy();

    // Custom ActionHandler
    registerActionHandler('custom-ping', (action) => ({
      ok: true,
      message: `Pong from ${action.id}`,
    }));
    useExtensionRegistries.getState().registerAction({
      id: 'ping-action',
      extensionType: 'action',
      title: 'Пинг плагина',
      description: 'Тестовый обработчик',
      version: '1.0.0',
      enabled: true,
      operation: 'custom-ping',
    });

    const actionRes = executePlatformAction('ping-action');
    expect(actionRes.ok).toBe(true);
    expect(actionRes.message).toBe('Pong from ping-action');
  });

  it('8. Permission Engine & Persistent Event Log record actor identity, role, grants, denials, and JSON export', () => {
    usePermissionStore.getState().setActor({ actorId: 'usr-editor-7', actorName: 'Анна Редактор' });
    usePermissionStore.getState().setRole('editor');

    const denied = checkPermission('publish.release', 'Публикация', { entityId: 'page-home' });
    expect(denied).toBe(false);

    usePermissionStore.getState().setRole('admin');
    const granted = checkPermission('publish.release', 'Публикация', { entityId: 'page-home' });
    expect(granted).toBe(true);

    const events = useEventStore.getState().events;
    const denialEvent = events.find((e) => e.type === 'permission.denied');
    const grantEvent = events.find((e) => e.type === 'permission.granted');

    expect(denialEvent).toBeTruthy();
    expect(denialEvent?.actorId).toBe('usr-editor-7');
    expect(denialEvent?.actorRole).toBe('editor');
    expect(denialEvent?.entityId).toBe('page-home');

    expect(grantEvent).toBeTruthy();
    expect(grantEvent?.actorRole).toBe('admin');

    const exported = JSON.parse(useEventStore.getState().exportLog()) as {
      total: number;
      events: unknown[];
    };
    expect(exported.total).toBeGreaterThanOrEqual(2);
    expect(exported.events.length).toBeGreaterThanOrEqual(2);
  });
});
