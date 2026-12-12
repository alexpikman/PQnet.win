import { useMemo } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Layers3,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCoreStore } from '../core/store';
import { useExtensionRegistries } from '../core/extensions';
import { canAttachChild, canChangeEntityType } from '../core/schemaEngine';

export default function InspectorPanel() {
  const snapshot = useCoreStore((s) => s.draftSnapshot);
  const selectedId = useCoreStore((s) => s.selectedId);
  const renameSelected = useCoreStore((s) => s.renameSelected);
  const updateProperties = useCoreStore((s) => s.updateProperties);
  const toggleVisibility = useCoreStore((s) => s.toggleVisibility);
  const moveEntity = useCoreStore((s) => s.moveEntity);
  const reorderEntity = useCoreStore((s) => s.reorderEntity);
  const changeEntityType = useCoreStore((s) => s.changeEntityType);
  const duplicateEntity = useCoreStore((s) => s.duplicateEntity);
  const archiveEntity = useCoreStore((s) => s.archiveEntity);
  const restoreEntity = useCoreStore((s) => s.restoreEntity);
  const deleteEntity = useCoreStore((s) => s.deleteEntity);
  const createEntity = useCoreStore((s) => s.createEntity);

  const entityTypes = useExtensionRegistries((s) => s.entityTypes);
  const selected = snapshot.entities[selectedId];

  const typeDef = useMemo(
    () => entityTypes.find((t) => t.typeKey === selected?.type),
    [entityTypes, selected?.type],
  );

  const linkableEntities = useMemo(
    () =>
      Object.values(snapshot.entities).filter(
        (e) => (e.type === 'page' || e.type === 'section') && e.status !== 'archived',
      ),
    [snapshot.entities],
  );

  const compatibleParents = useMemo(() => {
    if (!selected) return [];
    return Object.values(snapshot.entities).filter(
      (candidate) =>
        candidate.id !== selected.id &&
        candidate.status !== 'archived' &&
        canAttachChild(candidate.type, selected.type).ok,
    );
  }, [snapshot.entities, selected]);

  const convertibleTargets = useMemo(() => {
    if (!selected || !typeDef) return [];
    return typeDef.convertibleTo
      .map((key) => entityTypes.find((t) => t.typeKey === key))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .filter((target) => canChangeEntityType(selected, target.typeKey, snapshot).ok);
  }, [selected, typeDef, entityTypes, snapshot]);

  const creatableChildren = useMemo(() => {
    if (!selected) return [];
    return entityTypes.filter((def) => canAttachChild(selected.type, def.typeKey).ok);
  }, [entityTypes, selected]);

  if (!selected) {
    return <p className="empty-inspector">Выберите элемент в структуре или на холсте</p>;
  }

  const isRoot = snapshot.rootIds.includes(selected.id);
  const isArchived = selected.status === 'archived';

  return (
    <div className="panel-inner-col">
      <div className="inspector-entity">
        <div className="entity-icon">
          <FileText size={17} />
        </div>
        <div className="inspector-entity-meta">
          <b>{selected.name}</b>
          <small>
            {typeDef?.title ?? selected.type} · {selected.id}
          </small>
        </div>
      </div>

      <div className="inspector-quick-bar">
        <button title="Поднять выше" onClick={() => reorderEntity(selected.id, 'up')}>
          <ArrowUp size={13} />
        </button>
        <button title="Опустить ниже" onClick={() => reorderEntity(selected.id, 'down')}>
          <ArrowDown size={13} />
        </button>
        <button
          title={selected.visible === false ? 'Показать' : 'Скрыть'}
          onClick={() => toggleVisibility(selected.id)}
        >
          {selected.visible === false ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
        <button title="Дублировать" onClick={() => duplicateEntity(selected.id)}>
          <Copy size={13} />
        </button>
        {!isRoot && (
          <>
            <button
              title={isArchived ? 'Восстановить из архива' : 'Архивировать'}
              onClick={() => (isArchived ? restoreEntity(selected.id) : archiveEntity(selected.id))}
            >
              {isArchived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
            </button>
            <button title="Удалить" className="danger-icon-btn" onClick={() => deleteEntity(selected.id)}>
              <Trash2 size={13} />
            </button>
          </>
        )}
      </div>

      <div className="inspector-scroll">
        <div className="inspector-section">
          <div className="section-title">Основные параметры</div>
          <label>Название</label>
          <input
            className="property-input"
            value={selected.name}
            onChange={(event) => renameSelected(event.target.value)}
          />

          <label>Тип сущности</label>
          {convertibleTargets.length > 0 ? (
            <select
              className="property-input"
              value={selected.type}
              onChange={(event) => changeEntityType(selected.id, event.target.value)}
            >
              <option value={selected.type}>{typeDef?.title ?? selected.type}</option>
              {convertibleTargets.map((target) => (
                <option key={target.typeKey} value={target.typeKey}>
                  Преобразовать в: {target.title}
                </option>
              ))}
            </select>
          ) : (
            <div className="readonly-field">
              <span>{typeDef?.title ?? selected.type}</span>
              <small>{selected.type}</small>
            </div>
          )}

          {!isRoot && (
            <>
              <label>Родительский контейнер</label>
              <select
                className="property-input"
                value={selected.parentId ?? ''}
                onChange={(event) => moveEntity(selected.id, event.target.value || null)}
              >
                {compatibleParents.map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {parent.name} ({parent.type})
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        <div className="inspector-section">
          <div className="section-title">Схема и свойства</div>
          {(typeDef?.fields ?? []).length === 0 && (
            <p className="inspector-muted-note">У этого типа нет дополнительных полей схемы.</p>
          )}
          {(typeDef?.fields ?? []).map((field) => {
            const rawValue = selected.properties[field.key] ?? field.defaultValue ?? '';
            if (field.type === 'boolean') {
              return (
                <label key={field.key} className="inspector-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(rawValue)}
                    onChange={(event) => updateProperties(selected.id, { [field.key]: event.target.checked })}
                  />
                  <span>{field.label}</span>
                </label>
              );
            }
            if (field.type === 'select') {
              return (
                <div key={field.key}>
                  <label>{field.label}</label>
                  <select
                    className="property-input"
                    value={String(rawValue)}
                    onChange={(event) => updateProperties(selected.id, { [field.key]: event.target.value })}
                  >
                    {(field.options ?? []).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }
            if (field.type === 'entityRef') {
              return (
                <div key={field.key}>
                  <label>{field.label}</label>
                  <select
                    className="property-input"
                    value={String(rawValue)}
                    onChange={(event) => {
                      const targetId = event.target.value;
                      const targetEntity = snapshot.entities[targetId];
                      const nextProps: Record<string, unknown> = { [field.key]: targetId };
                      if (targetEntity && typeof targetEntity.properties.path === 'string') {
                        nextProps.href = targetEntity.properties.path;
                      }
                      updateProperties(selected.id, nextProps);
                    }}
                  >
                    <option value="">Без привязки (внешний URL)</option>
                    {linkableEntities.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({String(item.properties.path ?? item.type)})
                      </option>
                    ))}
                  </select>
                </div>
              );
            }
            if (field.type === 'textarea') {
              return (
                <div key={field.key}>
                  <label>{field.label}</label>
                  <textarea
                    className="property-textarea"
                    rows={3}
                    value={String(rawValue)}
                    onChange={(event) => updateProperties(selected.id, { [field.key]: event.target.value })}
                  />
                </div>
              );
            }
            if (field.type === 'color') {
              return (
                <div key={field.key} className="property-row">
                  <span>{field.label}</span>
                  <input
                    type="color"
                    className="property-color"
                    value={String(rawValue || '#4353ff')}
                    onChange={(event) => updateProperties(selected.id, { [field.key]: event.target.value })}
                  />
                </div>
              );
            }
            return (
              <div key={field.key}>
                <label>
                  {field.label}
                  {field.required ? ' *' : ''}
                </label>
                <input
                  className="property-input"
                  type={field.type === 'number' ? 'number' : 'text'}
                  value={String(rawValue)}
                  onChange={(event) =>
                    updateProperties(selected.id, {
                      [field.key]: field.type === 'number' ? Number(event.target.value) : event.target.value,
                    })
                  }
                />
              </div>
            );
          })}
        </div>

        {creatableChildren.length > 0 && !isArchived && (
          <div className="inspector-section">
            <div className="section-title">Быстрое добавление внутрь</div>
            <div className="inspector-child-chips">
              {creatableChildren.map((childDef) => (
                <button key={childDef.typeKey} onClick={() => createEntity(childDef.typeKey, selected.id)}>
                  <Plus size={12} /> {childDef.title}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="inspector-section">
          <div className="section-title">Жизненный цикл и метаданные</div>
          <div className="property-row">
            <span>Статус</span>
            <b>
              {selected.status === 'published'
                ? 'Опубликовано'
                : selected.status === 'archived'
                  ? 'В архиве'
                  : 'Черновик'}
            </b>
          </div>
          <div className="property-row">
            <span>Видимость</span>
            <b>{selected.visible === false ? 'Скрыт' : 'Отображается'}</b>
          </div>
          <div className="property-row">
            <span>Версия сущности</span>
            <b className="tabular-nums">v{selected.version}.0</b>
          </div>
          <div className="property-row">
            <span>Дочерние элементы</span>
            <b className="tabular-nums">{selected.childIds.length}</b>
          </div>
          <div className="code-field">
            <Layers3 size={12} />
            <span>{selected.id}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
