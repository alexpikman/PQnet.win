import { useMemo, useState, type DragEvent, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Blocks,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Globe2,
  Layers3,
  Link2,
  Menu,
  MousePointerClick,
  Plus,
  Search,
  Trash2,
  Workflow,
  Puzzle,
} from 'lucide-react';
import { useCoreStore } from '../core/store';
import type { Entity } from '../core/model';
import { useExtensionRegistries } from '../core/extensions';
import { canAttachChild } from '../core/schemaEngine';

const ICON_MAP: Record<string, typeof Globe2> = {
  globe: Globe2,
  menu: Menu,
  layers: Layers3,
  'file-text': FileText,
  blocks: Blocks,
  'mouse-pointer-click': MousePointerClick,
  link: Link2,
};

interface Props {
  onOpenExtensions?: () => void;
}

export default function StructurePanel({ onOpenExtensions }: Props) {
  const snapshot = useCoreStore((s) => s.draftSnapshot);
  const selectedId = useCoreStore((s) => s.selectedId);
  const select = useCoreStore((s) => s.select);
  const createEntity = useCoreStore((s) => s.createEntity);
  const moveEntity = useCoreStore((s) => s.moveEntity);
  const reorderEntity = useCoreStore((s) => s.reorderEntity);
  const toggleVisibility = useCoreStore((s) => s.toggleVisibility);
  const duplicateEntity = useCoreStore((s) => s.duplicateEntity);
  const deleteEntity = useCoreStore((s) => s.deleteEntity);
  const setMode = useCoreStore((s) => s.setMode);

  const entityTypes = useExtensionRegistries((s) => s.entityTypes);
  const typeDefMap = useMemo(
    () => new Map(entityTypes.map((def) => [def.typeKey, def])),
    [entityTypes],
  );

  const [query, setQuery] = useState('');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [draggedEntityId, setDraggedEntityId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const selected = snapshot.entities[selectedId];
  const creatableTypes = useMemo(() => {
    const parentType = selected?.type ?? null;
    return entityTypes.filter((def) => canAttachChild(parentType, def.typeKey).ok);
  }, [entityTypes, selected]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return Object.values(snapshot.entities).filter(
      (item) => item.name.toLowerCase().includes(q) || item.type.toLowerCase().includes(q),
    );
  }, [snapshot, query]);

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDrop = (targetId: string, event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const sourceId = event.dataTransfer.getData('text/pqnet-entity') || draggedEntityId;
    setDraggedEntityId(null);
    setDropTargetId(null);
    if (!sourceId || sourceId === targetId) return;
    moveEntity(sourceId, targetId);
  };

  const renderTree = (entity: Entity, depth = 0): ReactNode => {
    const def = typeDefMap.get(entity.type);
    const Icon = (def && ICON_MAP[def.icon]) || Blocks;
    const isCollapsed = Boolean(collapsedIds[entity.id]);
    const hasChildren = entity.childIds.length > 0;
    const isSelected = selectedId === entity.id;

    return (
      <div key={entity.id}>
        <div
          className={`tree-row-wrap ${isSelected ? 'selected' : ''} ${dropTargetId === entity.id ? 'drop-target' : ''} ${
            entity.visible === false ? 'is-hidden-entity' : ''
          } ${entity.status === 'archived' ? 'is-archived-entity' : ''}`}
          style={{ paddingLeft: 10 + depth * 14 }}
          draggable={!snapshot.rootIds.includes(entity.id)}
          onDragStart={(e) => {
            setDraggedEntityId(entity.id);
            e.dataTransfer.setData('text/pqnet-entity', entity.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragOver={(e) => {
            if (draggedEntityId && draggedEntityId !== entity.id) {
              e.preventDefault();
              setDropTargetId(entity.id);
            }
          }}
          onDragLeave={() => {
            if (dropTargetId === entity.id) setDropTargetId(null);
          }}
          onDrop={(e) => handleDrop(entity.id, e)}
          onClick={() => select(entity.id)}
        >
          <button
            type="button"
            className="tree-chevron-btn"
            onClick={(e) => {
              e.stopPropagation();
              if (hasChildren) toggleCollapse(entity.id);
            }}
            aria-label="Раскрыть"
          >
            {hasChildren ? isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} /> : null}
          </button>
          <Icon size={14} className="tree-type-icon" />
          <span className="tree-name">{entity.name}</span>
          {entity.status === 'archived' && <small className="tree-match-type">архив</small>}
          {entity.visible === false && <EyeOff size={12} className="tree-muted-icon" />}
          {isSelected && (
            <div className="tree-row-actions" onClick={(e) => e.stopPropagation()}>
              <button title="Выше" onClick={() => reorderEntity(entity.id, 'up')}>
                <ArrowUp size={12} />
              </button>
              <button title="Ниже" onClick={() => reorderEntity(entity.id, 'down')}>
                <ArrowDown size={12} />
              </button>
              <button title={entity.visible === false ? 'Показать' : 'Скрыть'} onClick={() => toggleVisibility(entity.id)}>
                {entity.visible === false ? <Eye size={12} /> : <EyeOff size={12} />}
              </button>
              <button title="Дублировать" onClick={() => duplicateEntity(entity.id)}>
                <Copy size={12} />
              </button>
              {!snapshot.rootIds.includes(entity.id) && (
                <button title="Удалить" onClick={() => deleteEntity(entity.id)}>
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          )}
        </div>
        {hasChildren &&
          !isCollapsed &&
          entity.childIds.map((id) => snapshot.entities[id] && renderTree(snapshot.entities[id], depth + 1))}
      </div>
    );
  };

  const rootSite = snapshot.entities[snapshot.rootIds[0]];

  return (
    <div className="panel-inner-col">
      <div className="site-card" onClick={() => rootSite && select(rootSite.id)}>
        <div className="site-card-icon">
          <Globe2 size={16} />
        </div>
        <div className="site-card-copy">
          <b>{String(rootSite?.properties.domain || rootSite?.name || 'pqnet.win')}</b>
          <small>
            {Object.keys(snapshot.entities).length} сущн. · rev.{snapshot.revision}
          </small>
        </div>
      </div>

      <div className="tree-toolbar">
        <span>Дерево структуры</span>
        <div className="tree-toolbar-actions">
          <button
            className="tree-add-btn"
            title="Добавить дочерний элемент"
            onClick={() => setCreateMenuOpen((v) => !v)}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {createMenuOpen && (
        <div className="tree-create-menu">
          <div className="tree-create-head">
            <span>Добавить в «{selected?.name ?? 'Проект'}»</span>
          </div>
          {creatableTypes.length > 0 ? (
            <div className="tree-create-grid">
              {creatableTypes.map((def) => (
                <button
                  key={def.typeKey}
                  onClick={() => {
                    createEntity(def.typeKey, selected?.id);
                    setCreateMenuOpen(false);
                  }}
                >
                  <Plus size={12} />
                  <span>{def.title}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="tree-create-empty">
              У выбранного элемента ({selected?.type}) нет допустимых дочерних типов. Выберите страницу, блок или раздел.
            </p>
          )}
        </div>
      )}

      <div className="tree-search">
        <Search size={13} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск по структуре..."
        />
      </div>

      <div className="tree-list">
        {query.trim()
          ? matches.map((entity) => {
              const def = typeDefMap.get(entity.type);
              const Icon = (def && ICON_MAP[def.icon]) || Blocks;
              return (
                <button
                  key={entity.id}
                  className={`tree-row ${selectedId === entity.id ? 'selected' : ''}`}
                  onClick={() => select(entity.id)}
                >
                  <Icon size={14} />
                  <span className="tree-name">{entity.name}</span>
                  <small className="tree-match-type">{def?.title ?? entity.type}</small>
                </button>
              );
            })
          : snapshot.rootIds.map((id) => snapshot.entities[id] && renderTree(snapshot.entities[id]))}
      </div>

      <div className="left-bottom">
        <button className="library-link-btn" onClick={() => setMode('structure')}>
          <Workflow size={15} />
          <span>Карта иерархии</span>
          <small>{snapshot.rootIds.length} корн.</small>
        </button>
        {onOpenExtensions && (
          <button className="library-link-btn" onClick={onOpenExtensions}>
            <Puzzle size={15} />
            <span>Реестр расширений</span>
            <small>{entityTypes.length} типов</small>
          </button>
        )}
      </div>
    </div>
  );
}
