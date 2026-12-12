import { useMemo, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Globe2,
  Layers3,
  Monitor,
  Plus,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { useCoreStore } from '../core/store';
import type { CoreSnapshot, Entity } from '../core/model';
import { useExtensionRegistries } from '../core/extensions';
import { UniversalEntityRenderer } from '../runtime/entityRenderer';

export default function LiveSiteCanvas() {
  const draftSnapshot = useCoreStore((s) => s.draftSnapshot);
  const publishedSnapshot = useCoreStore((s) => s.publishedSnapshot);
  const selectedId = useCoreStore((s) => s.selectedId);
  const activePageId = useCoreStore((s) => s.activePageId);
  const mode = useCoreStore((s) => s.mode);
  const viewport = useCoreStore((s) => s.viewport);
  const previewSource = useCoreStore((s) => s.previewSource);

  const setMode = useCoreStore((s) => s.setMode);
  const setViewport = useCoreStore((s) => s.setViewport);
  const setPreviewSource = useCoreStore((s) => s.setPreviewSource);
  const select = useCoreStore((s) => s.select);
  const setActivePage = useCoreStore((s) => s.setActivePage);
  const reorderEntity = useCoreStore((s) => s.reorderEntity);
  const toggleVisibility = useCoreStore((s) => s.toggleVisibility);
  const duplicateEntity = useCoreStore((s) => s.duplicateEntity);
  const deleteEntity = useCoreStore((s) => s.deleteEntity);
  const insertComponent = useCoreStore((s) => s.insertComponent);
  const createEntity = useCoreStore((s) => s.createEntity);

  const components = useExtensionRegistries((s) => s.components);
  const entityTypes = useExtensionRegistries((s) => s.entityTypes);
  const typeLabelMap = useMemo(
    () => new Map(entityTypes.map((t) => [t.typeKey, t.title])),
    [entityTypes],
  );

  const activeSnapshot: CoreSnapshot =
    mode === 'preview' && previewSource === 'published' && publishedSnapshot
      ? publishedSnapshot
      : draftSnapshot;

  const rootSite = activeSnapshot.entities[activeSnapshot.rootIds[0]];
  const pages = useMemo(
    () =>
      Object.values(activeSnapshot.entities).filter(
        (item) => item.type === 'page' && item.status !== 'archived',
      ),
    [activeSnapshot],
  );
  const activePage = activeSnapshot.entities[activePageId] ?? pages[0];
  const selected = activeSnapshot.entities[selectedId];

  const mainMenu = useMemo(
    () =>
      Object.values(activeSnapshot.entities).find(
        (item) => item.type === 'menu' && item.status !== 'archived',
      ),
    [activeSnapshot],
  );

  const navItems = useMemo(() => {
    if (!mainMenu) return [];
    return mainMenu.childIds
      .map((id) => activeSnapshot.entities[id])
      .filter((item): item is Entity => Boolean(item) && item.status !== 'archived' && item.visible !== false);
  }, [mainMenu, activeSnapshot]);

  const handleActionClick = (entity: Entity) => {
    if (mode === 'edit') {
      select(entity.id);
      return;
    }
    const targetId = entity.properties.targetEntityId;
    if (typeof targetId === 'string' && activeSnapshot.entities[targetId]) {
      const target = activeSnapshot.entities[targetId];
      if (target.status === 'archived') return;
      if (target.type === 'page') {
        setActivePage(target.id);
        return;
      }
      if (target.type === 'section') {
        const childPageId = target.childIds.find(
          (cid) => activeSnapshot.entities[cid]?.type === 'page' && activeSnapshot.entities[cid]?.status !== 'archived',
        );
        if (childPageId) setActivePage(childPageId);
      }
    }
  };

  const renderStructureNode = (entity: Entity): ReactNode => {
    const children = entity.childIds
      .map((id) => activeSnapshot.entities[id])
      .filter((item): item is Entity => Boolean(item));

    return (
      <div key={entity.id} className="structure-graph-node-wrap">
        <button
          className={`structure-graph-card ${selectedId === entity.id ? 'selected' : ''} ${
            entity.status === 'archived' ? 'canvas-hidden-dim' : ''
          }`}
          onClick={() => select(entity.id)}
        >
          <div className="structure-graph-type">
            {typeLabelMap.get(entity.type) ?? entity.type} · {entity.status}
          </div>
          <b>{entity.name}</b>
          <small>
            v{entity.version} · {entity.childIds.length} связ.
          </small>
        </button>
        {children.length > 0 && (
          <div className="structure-graph-children">{children.map((child) => renderStructureNode(child))}</div>
        )}
      </div>
    );
  };

  const pageBlocks = (activePage?.childIds ?? [])
    .map((id) => activeSnapshot.entities[id])
    .filter(
      (item): item is Entity =>
        Boolean(item) &&
        item.status !== 'archived' &&
        (mode === 'edit' || item.visible !== false),
    );

  const viewportWidth = viewport === 'desktop' ? '100%' : viewport === 'tablet' ? '820px' : '390px';

  return (
    <main className="canvas-area">
      <div className="canvas-toolbar">
        <div className="breadcrumbs">
          <span>{rootSite?.name ?? 'PQnet'}</span>
          <span>/</span>
          <select
            className="canvas-page-select"
            value={activePage?.id ?? ''}
            onChange={(e) => setActivePage(e.target.value)}
            aria-label="Активная страница"
          >
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({String(p.properties.path ?? '/')})
              </option>
            ))}
          </select>
          {selected && selected.id !== activePage?.id && (
            <>
              <span>/</span>
              <b>{selected.name}</b>
            </>
          )}
        </div>

        <div className="canvas-tools">
          {mode === 'preview' && (
            <div className="mode-switch" role="group" aria-label="Источник предпросмотра">
              <button
                className={previewSource === 'draft' ? 'active' : ''}
                onClick={() => setPreviewSource('draft')}
              >
                Черновик
              </button>
              <button
                className={previewSource === 'published' ? 'active' : ''}
                onClick={() => setPreviewSource('published')}
                disabled={!publishedSnapshot}
              >
                Опубликовано
              </button>
            </div>
          )}

          {mode !== 'structure' && (
            <div className="mode-switch" role="group" aria-label="Размер экрана">
              <button
                className={viewport === 'desktop' ? 'active' : ''}
                title="Desktop 1440"
                onClick={() => setViewport('desktop')}
              >
                <Monitor size={13} />
              </button>
              <button
                className={viewport === 'tablet' ? 'active' : ''}
                title="Tablet 820"
                onClick={() => setViewport('tablet')}
              >
                <Tablet size={13} />
              </button>
              <button
                className={viewport === 'mobile' ? 'active' : ''}
                title="Mobile 390"
                onClick={() => setViewport('mobile')}
              >
                <Smartphone size={13} />
              </button>
            </div>
          )}

          <div className="mode-switch">
            <button className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')}>
              <Code2 size={14} /> Редактор
            </button>
            <button className={mode === 'preview' ? 'active' : ''} onClick={() => setMode('preview')}>
              <Eye size={14} /> Просмотр
            </button>
            <button className={mode === 'structure' ? 'active' : ''} onClick={() => setMode('structure')}>
              <Layers3 size={14} /> Слои
            </button>
          </div>
        </div>
      </div>

      <div className="canvas-scroll">
        {mode === 'structure' ? (
          <div className="structure-view-canvas">
            <div className="structure-view-head">
              <h3>Карта иерархии ядра</h3>
              <p>Нажмите на любой узел для редактирования параметров и связей в инспекторе.</p>
            </div>
            <div className="structure-graph-scroll">
              {activeSnapshot.rootIds.map(
                (id) => activeSnapshot.entities[id] && renderStructureNode(activeSnapshot.entities[id]),
              )}
            </div>
          </div>
        ) : (
          <div
            className={`site-preview-frame ${mode === 'preview' ? 'is-preview' : 'is-edit'}`}
            style={{ maxWidth: viewportWidth }}
          >
            <nav className="site-preview-nav">
              <button
                type="button"
                className="site-preview-brand"
                onClick={() => {
                  if (mode === 'edit' && rootSite) select(rootSite.id);
                  else if (pages[0]) setActivePage(pages[0].id);
                }}
              >
                <Globe2 size={16} />
                <span>{rootSite?.name ?? 'PQnet'}</span>
              </button>

              <div className="site-preview-links">
                {navItems.map((nav) => {
                  const firstPageId = nav.childIds.find(
                    (cid) => activeSnapshot.entities[cid]?.type === 'page' && activeSnapshot.entities[cid]?.status !== 'archived',
                  );
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      className={mode === 'edit' && selectedId === nav.id ? 'active-nav' : ''}
                      onClick={() => {
                        if (mode === 'edit') {
                          select(nav.id);
                        } else if (nav.type === 'link') {
                          handleActionClick(nav);
                        } else if (firstPageId) {
                          setActivePage(firstPageId);
                        }
                      }}
                    >
                      {String(nav.properties.label ?? nav.name)}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="site-preview-nav-cta"
                onClick={() => {
                  const studioPage = pages.find((p) => p.properties.path === '/studio') ?? pages[1] ?? pages[0];
                  if (studioPage) setActivePage(studioPage.id);
                }}
              >
                <span>{String(rootSite?.properties.domain ?? 'pqnet.win')}</span>
              </button>
            </nav>

            <div className="site-preview-blocks">
              {pageBlocks.length === 0 ? (
                <div className="canvas-empty-page">
                  <FileText size={24} />
                  <h4>Страница «{activePage?.name}» пока пуста</h4>
                  <p>Добавьте блок из каталога компонентов ниже или через панель «Компоненты».</p>
                </div>
              ) : (
                pageBlocks.map((block) => {
                  const isSelected = mode === 'edit' && selectedId === block.id;
                  const surface = String(block.properties.surface ?? 'pearl');
                  return (
                    <section
                      key={block.id}
                      className={`canvas-block surface-${surface} ${isSelected ? 'is-selected' : ''} ${
                        block.visible === false ? 'canvas-hidden-dim' : ''
                      }`}
                      onClick={() => {
                        if (mode === 'edit') select(block.id);
                      }}
                    >
                      {mode === 'edit' && isSelected && (
                        <div className="canvas-block-toolbar" onClick={(e) => e.stopPropagation()}>
                          <span>{block.name}</span>
                          <div className="canvas-block-toolbar-btns">
                            <button title="Выше" onClick={() => reorderEntity(block.id, 'up')}>
                              <ArrowUp size={13} />
                            </button>
                            <button title="Ниже" onClick={() => reorderEntity(block.id, 'down')}>
                              <ArrowDown size={13} />
                            </button>
                            <button title="Добавить кнопку" onClick={() => createEntity('button', block.id, 'Кнопка')}>
                              <Plus size={13} />
                            </button>
                            <button
                              title={block.visible === false ? 'Показать' : 'Скрыть'}
                              onClick={() => toggleVisibility(block.id)}
                            >
                              {block.visible === false ? <Eye size={13} /> : <EyeOff size={13} />}
                            </button>
                            <button title="Дублировать" onClick={() => duplicateEntity(block.id)}>
                              <Copy size={13} />
                            </button>
                            <button title="Удалить" onClick={() => deleteEntity(block.id)}>
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      )}
                      <UniversalEntityRenderer
                        entity={block}
                        snapshot={activeSnapshot}
                        mode={mode}
                        selectedId={selectedId}
                        onSelect={select}
                        onAction={handleActionClick}
                      />
                    </section>
                  );
                })
              )}
            </div>

            {mode === 'edit' && activePage && (
              <div className="canvas-quick-insert">
                <span>Добавить компонент на «{activePage.name}»:</span>
                <div className="canvas-insert-buttons">
                  {components
                    .filter((c) => c.enabled !== false && c.entityType === 'block')
                    .slice(0, 6)
                    .map((comp) => (
                      <button
                        key={comp.id}
                        onClick={() => insertComponent(comp.componentKey, activePage.id)}
                      >
                        <Plus size={12} /> {comp.title}
                      </button>
                    ))}
                </div>
              </div>
            )}

            <footer className="site-preview-footer">
              <span>
                {rootSite?.name ?? 'PQnet'} · {String(rootSite?.properties.tagline ?? 'Цифровая платформа')}
              </span>
              <span>
                {activePage?.name ?? 'Главная'} ·{' '}
                {mode === 'preview' && previewSource === 'published' ? 'Опубликовано' : 'Рабочий черновик'}
              </span>
            </footer>
          </div>
        )}
      </div>
    </main>
  );
}
