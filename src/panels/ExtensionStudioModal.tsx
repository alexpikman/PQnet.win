import { useState } from 'react';
import {
  Blocks,
  Database,
  Layers3,
  Play,
  Plus,
  Puzzle,
  Trash2,
  X,
} from 'lucide-react';
import {
  useExtensionRegistries,
  type ComponentTemplateKind,
  type DataAdapterFilterRule,
  type ExtensionFieldSchema,
  type SafeActionOperation,
} from '../core/extensions';
import { usePanelRegistry } from '../layout/panelRegistry';
import { checkPermission } from '../core/permissions';
import { useCoreStore } from '../core/store';
import PanelBuilder from '../layout/PanelBuilder';

type TabKey = 'entities' | 'adapters' | 'actions' | 'components' | 'panels';

export default function ExtensionStudioModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<TabKey>('entities');
  const [error, setError] = useState('');
  const notify = useCoreStore((s) => s.notify);

  const entityTypes = useExtensionRegistries((s) => s.entityTypes);
  const dataAdapters = useExtensionRegistries((s) => s.dataAdapters);
  const actions = useExtensionRegistries((s) => s.actions);
  const components = useExtensionRegistries((s) => s.components);

  const registerEntityType = useExtensionRegistries((s) => s.registerEntityType);
  const removeEntityType = useExtensionRegistries((s) => s.removeEntityType);
  const registerDataAdapter = useExtensionRegistries((s) => s.registerDataAdapter);
  const removeDataAdapter = useExtensionRegistries((s) => s.removeDataAdapter);
  const registerAction = useExtensionRegistries((s) => s.registerAction);
  const removeAction = useExtensionRegistries((s) => s.removeAction);
  const registerComponent = useExtensionRegistries((s) => s.registerComponent);
  const removeComponent = useExtensionRegistries((s) => s.removeComponent);

  const panelDefinitions = usePanelRegistry((s) => s.definitions);
  const removePanelDef = usePanelRegistry((s) => s.remove);

  // Entity Type form
  const [entKey, setEntKey] = useState('article');
  const [entTitle, setEntTitle] = useState('Статья');
  const [entDesc, setEntDesc] = useState('Типизированный материал с автором и категорией');
  const [entParents, setEntParents] = useState<string[]>(['section', 'page']);
  const [entChildren, setEntChildren] = useState<string[]>(['block', 'button', 'link']);
  const [entFields, setEntFields] = useState<ExtensionFieldSchema[]>([
    { key: 'title', label: 'Заголовок', type: 'text', defaultValue: 'Новая статья', required: true },
    { key: 'subtitle', label: 'Анонс', type: 'textarea', defaultValue: 'Краткое описание материала' },
  ]);

  // Data Adapter form
  const [adpId, setAdpId] = useState('core.published-pages');
  const [adpTitle, setAdpTitle] = useState('Опубликованные страницы');
  const [adpDesc, setAdpDesc] = useState('Безопасная выборка страниц по фильтру статуса');
  const [adpSource, setAdpSource] = useState<'entities' | 'workspaces' | 'events' | 'versions' | 'assets'>('entities');
  const [adpFilters, setAdpFilters] = useState<DataAdapterFilterRule[]>([
    { field: 'type', operator: 'equals', value: 'page' },
  ]);
  const [adpLimit, setAdpLimit] = useState(15);

  // Action form
  const [actId, setActId] = useState('create-article-action');
  const [actTitle, setActTitle] = useState('Быстрое создание сущности');
  const [actDesc, setActDesc] = useState('Создаёт элемент выбранного типа в структуре');
  const [actOp, setActOp] = useState<SafeActionOperation>('create-entity');
  const [actTargetType, setActTargetType] = useState('block');
  const [actPropKey, setActPropKey] = useState('surface');
  const [actPropVal, setActPropVal] = useState('glass');
  const [actMsg, setActMsg] = useState('Операция выполнена');

  // Component form
  const [cmpKey, setCmpKey] = useState('feature-highlight');
  const [cmpTitle, setCmpTitle] = useState('Витрина возможностей');
  const [cmpCategory, setCmpCategory] = useState('Пользовательские');
  const [cmpDesc, setCmpDesc] = useState('Карточка с заголовком, тезисами и перламутровой поверхностью');
  const [cmpTemplate, setCmpTemplate] = useState<ComponentTemplateKind>('cta-banner');
  const [cmpEntityType, setCmpEntityType] = useState('block');
  const [cmpDefaultTitle, setCmpDefaultTitle] = useState('Новое решение на платформе');
  const [cmpDefaultSubtitle, setCmpDefaultSubtitle] = useState('Настраивается через инспектор свойств');

  const guardManage = () => {
    if (!checkPermission('registry.manage', 'Изменение реестра расширений')) {
      setError('Недостаточно прав: переключите роль на «Администратор» в панели диагностики.');
      return false;
    }
    setError('');
    return true;
  };

  const handleSaveEntity = () => {
    if (!guardManage()) return;
    try {
      registerEntityType({
        id: `entity-${entKey.trim()}`,
        extensionType: 'entity',
        typeKey: entKey.trim(),
        title: entTitle.trim(),
        description: entDesc.trim(),
        icon: 'blocks',
        version: '1.0.0',
        allowedParents: entParents,
        allowedChildren: entChildren,
        convertibleTo: [],
        permissions: ['entity.create', 'entity.edit'],
        compatibility: { minCoreVersion: 1 },
        fields: entFields.filter((f) => f.key.trim() && f.label.trim()),
      });
      notify(`Тип сущности «${entTitle}» добавлен в Entity Registry`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка регистрации типа');
    }
  };

  const handleSaveAdapter = () => {
    if (!guardManage()) return;
    try {
      registerDataAdapter({
        id: adpId.trim(),
        extensionType: 'data-adapter',
        title: adpTitle.trim(),
        description: adpDesc.trim(),
        version: '1.0.0',
        sourceKind: adpSource,
        filters: adpFilters.filter((f) => f.value.trim() !== ''),
        sortBy: 'name',
        sortDirection: 'asc',
        defaultLimit: adpLimit,
        compatibility: { minCoreVersion: 1 },
      });
      notify(`Источник данных «${adpTitle}» зарегистрирован`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка регистрации адаптера');
    }
  };

  const handleSaveAction = () => {
    if (!guardManage()) return;
    try {
      registerAction({
        id: actId.trim(),
        extensionType: 'action',
        title: actTitle.trim(),
        description: actDesc.trim(),
        version: '1.0.0',
        operation: actOp,
        targetEntityType: actTargetType,
        propKey: actPropKey,
        propValue: actPropVal,
        message: actMsg,
        compatibility: { minCoreVersion: 1 },
      });
      notify(`Действие «${actTitle}» добавлено в Action Registry`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка регистрации действия');
    }
  };

  const handleSaveComponent = () => {
    if (!guardManage()) return;
    try {
      registerComponent({
        id: `comp-${cmpKey.trim()}`,
        extensionType: 'component',
        componentKey: cmpKey.trim(),
        entityType: cmpEntityType,
        template: cmpTemplate,
        category: cmpCategory.trim() || 'Пользовательские',
        title: cmpTitle.trim(),
        description: cmpDesc.trim(),
        version: '1.0.0',
        defaultName: cmpTitle.trim(),
        defaultProperties: {
          variant: cmpTemplate,
          kicker: cmpCategory.trim(),
          title: cmpDefaultTitle,
          subtitle: cmpDefaultSubtitle,
          surface: 'pearl',
        },
        fieldBindings: [
          { key: 'title', label: 'Заголовок', type: 'text' },
          { key: 'subtitle', label: 'Описание', type: 'textarea' },
        ],
        compatibility: { minCoreVersion: 1 },
      });
      notify(`Компонент «${cmpTitle}» добавлен в Component Registry`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка регистрации компонента');
    }
  };

  return (
    <div
      className="panel-builder-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="extension-studio-modal">
        <header className="extension-studio-head">
          <div>
            <span>Центр расширений платформы</span>
            <h2>Декларативные реестры PQnet Core</h2>
            <p>
              Создавайте типы сущностей, источники данных, безопасные действия, визуальные компоненты и панели без изменения кода приложения.
            </p>
          </div>
          <button className="studio-close-btn" onClick={onClose}>
            <X size={17} />
          </button>
        </header>

        <nav className="extension-studio-tabs">
          <button className={tab === 'entities' ? 'active' : ''} onClick={() => setTab('entities')}>
            <Layers3 size={14} /> Типы сущностей ({entityTypes.length})
          </button>
          <button className={tab === 'adapters' ? 'active' : ''} onClick={() => setTab('adapters')}>
            <Database size={14} /> Источники данных ({dataAdapters.length})
          </button>
          <button className={tab === 'actions' ? 'active' : ''} onClick={() => setTab('actions')}>
            <Play size={14} /> Действия ({actions.length})
          </button>
          <button className={tab === 'components' ? 'active' : ''} onClick={() => setTab('components')}>
            <Blocks size={14} /> Компоненты ({components.length})
          </button>
          <button className={tab === 'panels' ? 'active' : ''} onClick={() => setTab('panels')}>
            <Puzzle size={14} /> Панели ({panelDefinitions.length})
          </button>
        </nav>

        {error && <div className="panel-builder-error">{error}</div>}

        <div className="extension-studio-body">
          {tab === 'entities' && (
            <div className="extension-split">
              <div className="extension-form">
                <h3>Новый тип сущности</h3>
                <div className="panel-builder-grid compact">
                  <label>
                    Ключ типа (латиница)
                    <input value={entKey} onChange={(e) => setEntKey(e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
                  </label>
                  <label>
                    Название
                    <input value={entTitle} onChange={(e) => setEntTitle(e.target.value)} />
                  </label>
                  <label className="wide">
                    Описание
                    <input value={entDesc} onChange={(e) => setEntDesc(e.target.value)} />
                  </label>
                  <div className="wide">
                    <b>Допустимые родители</b>
                    <div className="panel-builder-options">
                      {entityTypes.map((item) => (
                        <label key={item.typeKey}>
                          <input
                            type="checkbox"
                            checked={entParents.includes(item.typeKey)}
                            onChange={() =>
                              setEntParents((p) =>
                                p.includes(item.typeKey) ? p.filter((k) => k !== item.typeKey) : [...p, item.typeKey],
                              )
                            }
                          />
                          {item.title}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="wide">
                    <b>Допустимые дочерние типы</b>
                    <div className="panel-builder-options">
                      {entityTypes.map((item) => (
                        <label key={item.typeKey}>
                          <input
                            type="checkbox"
                            checked={entChildren.includes(item.typeKey)}
                            onChange={() =>
                              setEntChildren((p) =>
                                p.includes(item.typeKey) ? p.filter((k) => k !== item.typeKey) : [...p, item.typeKey],
                              )
                            }
                          />
                          {item.title}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="wide">
                    <div className="field-builder-head">
                      <b>Поля схемы</b>
                      <button
                        type="button"
                        className="panel-mini-btn"
                        onClick={() =>
                          setEntFields((f) => [
                            ...f,
                            { key: `field_${f.length + 1}`, label: 'Новое поле', type: 'text', defaultValue: '' },
                          ])
                        }
                      >
                        <Plus size={12} /> Поле
                      </button>
                    </div>
                    <div className="field-builder-list">
                      {entFields.map((field, idx) => (
                        <div key={idx} className="field-builder-row">
                          <input
                            value={field.key}
                            placeholder="key"
                            onChange={(e) =>
                              setEntFields((list) =>
                                list.map((it, i) => (i === idx ? { ...it, key: e.target.value } : it)),
                              )
                            }
                          />
                          <input
                            value={field.label}
                            placeholder="Название"
                            onChange={(e) =>
                              setEntFields((list) =>
                                list.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)),
                              )
                            }
                          />
                          <select
                            value={field.type}
                            onChange={(e) =>
                              setEntFields((list) =>
                                list.map((it, i) =>
                                  i === idx ? { ...it, type: e.target.value as ExtensionFieldSchema['type'] } : it,
                                ),
                              )
                            }
                          >
                            <option value="text">Текст</option>
                            <option value="textarea">Многострочный</option>
                            <option value="number">Число</option>
                            <option value="boolean">Флаг</option>
                            <option value="url">URL</option>
                            <option value="color">Цвет</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setEntFields((list) => list.filter((_, i) => i !== idx))}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <button className="studio-primary-btn" onClick={handleSaveEntity}>
                  <Plus size={14} /> Зарегистрировать тип сущности
                </button>
              </div>
              <div className="extension-list">
                <h3>Зарегистрированные типы</h3>
                {entityTypes.map((item) => (
                  <div key={item.id} className="extension-item-card">
                    <div>
                      <b>
                        {item.title} <small>({item.typeKey})</small>
                      </b>
                      <p>{item.description}</p>
                      <small>
                        Полей: {item.fields.length} · v{item.version} · {item.builtIn ? 'Встроенный' : 'Пользовательский'}
                      </small>
                    </div>
                    {!item.builtIn && (
                      <button className="danger-icon-btn" onClick={() => removeEntityType(item.typeKey)}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'adapters' && (
            <div className="extension-split">
              <div className="extension-form">
                <h3>Декларативный источник данных</h3>
                <div className="panel-builder-grid compact">
                  <label>
                    Системный ID
                    <input value={adpId} onChange={(e) => setAdpId(e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
                  </label>
                  <label>
                    Название
                    <input value={adpTitle} onChange={(e) => setAdpTitle(e.target.value)} />
                  </label>
                  <label>
                    Коллекция ядра
                    <select value={adpSource} onChange={(e) => setAdpSource(e.target.value as typeof adpSource)}>
                      <option value="entities">Сущности ядра</option>
                      <option value="workspaces">Панели пространства</option>
                      <option value="events">События системы</option>
                      <option value="versions">Релизы и версии</option>
                      <option value="assets">Медиатека</option>
                    </select>
                  </label>
                  <label>
                    Лимит записей
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={adpLimit}
                      onChange={(e) => setAdpLimit(Number(e.target.value))}
                    />
                  </label>
                  <label className="wide">
                    Описание
                    <input value={adpDesc} onChange={(e) => setAdpDesc(e.target.value)} />
                  </label>
                  {adpSource === 'entities' && (
                    <div className="wide">
                      <div className="field-builder-head">
                        <b>Безопасные фильтры выборки</b>
                        <button
                          type="button"
                          className="panel-mini-btn"
                          onClick={() =>
                            setAdpFilters((f) => [...f, { field: 'type', operator: 'equals', value: 'block' }])
                          }
                        >
                          <Plus size={12} /> Фильтр
                        </button>
                      </div>
                      <div className="field-builder-list">
                        {adpFilters.map((rule, idx) => (
                          <div key={idx} className="field-builder-row">
                            <select
                              value={rule.field}
                              onChange={(e) =>
                                setAdpFilters((list) =>
                                  list.map((it, i) =>
                                    i === idx ? { ...it, field: e.target.value as DataAdapterFilterRule['field'] } : it,
                                  ),
                                )
                              }
                            >
                              <option value="type">Тип (type)</option>
                              <option value="status">Статус (status)</option>
                              <option value="visible">Видимость (visible)</option>
                              <option value="name">Название (name)</option>
                            </select>
                            <select
                              value={rule.operator}
                              onChange={(e) =>
                                setAdpFilters((list) =>
                                  list.map((it, i) =>
                                    i === idx
                                      ? { ...it, operator: e.target.value as DataAdapterFilterRule['operator'] }
                                      : it,
                                  ),
                                )
                              }
                            >
                              <option value="equals">Равно</option>
                              <option value="notEquals">Не равно</option>
                              <option value="contains">Содержит</option>
                            </select>
                            <input
                              value={rule.value}
                              placeholder="Значение..."
                              onChange={(e) =>
                                setAdpFilters((list) =>
                                  list.map((it, i) => (i === idx ? { ...it, value: e.target.value } : it)),
                                )
                              }
                            />
                            <button
                              type="button"
                              onClick={() => setAdpFilters((list) => list.filter((_, i) => i !== idx))}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <button className="studio-primary-btn" onClick={handleSaveAdapter}>
                  <Plus size={14} /> Зарегистрировать источник данных
                </button>
              </div>
              <div className="extension-list">
                <h3>Data Adapter Registry</h3>
                {dataAdapters.map((item) => (
                  <div key={item.id} className="extension-item-card">
                    <div>
                      <b>
                        {item.title} <small>({item.id})</small>
                      </b>
                      <p>{item.description}</p>
                      <small>
                        Источник: {item.sourceKind} · Фильтров: {item.filters.length} ·{' '}
                        {item.builtIn ? 'Встроенный' : 'Пользовательский'}
                      </small>
                    </div>
                    {!item.builtIn && (
                      <button className="danger-icon-btn" onClick={() => removeDataAdapter(item.id)}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'actions' && (
            <div className="extension-split">
              <div className="extension-form">
                <h3>Новое контролируемое действие</h3>
                <div className="panel-builder-grid compact">
                  <label>
                    ID действия
                    <input value={actId} onChange={(e) => setActId(e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
                  </label>
                  <label>
                    Название
                    <input value={actTitle} onChange={(e) => setActTitle(e.target.value)} />
                  </label>
                  <label className="wide">
                    Безопасный шаблон операции
                    <select value={actOp} onChange={(e) => setActOp(e.target.value as SafeActionOperation)}>
                      <option value="create-entity">Создать сущность выбранного типа</option>
                      <option value="update-entity-prop">Обновить свойство выбранной сущности</option>
                      <option value="toggle-entity-visibility">Переключить видимость элемента</option>
                      <option value="set-canvas-mode">Переключить режим холста</option>
                      <option value="publish-draft">Запустить публикацию версии</option>
                      <option value="notify">Показать уведомление и записать событие</option>
                    </select>
                  </label>
                  {actOp === 'create-entity' && (
                    <label className="wide">
                      Создаваемый тип сущности
                      <select value={actTargetType} onChange={(e) => setActTargetType(e.target.value)}>
                        {entityTypes.map((t) => (
                          <option key={t.typeKey} value={t.typeKey}>
                            {t.title} ({t.typeKey})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {actOp === 'update-entity-prop' && (
                    <>
                      <label>
                        Ключ свойства
                        <input value={actPropKey} onChange={(e) => setActPropKey(e.target.value)} />
                      </label>
                      <label>
                        Значение
                        <input value={actPropVal} onChange={(e) => setActPropVal(e.target.value)} />
                      </label>
                    </>
                  )}
                  {actOp === 'notify' && (
                    <label className="wide">
                      Текст уведомления
                      <input value={actMsg} onChange={(e) => setActMsg(e.target.value)} />
                    </label>
                  )}
                  <label className="wide">
                    Описание
                    <input value={actDesc} onChange={(e) => setActDesc(e.target.value)} />
                  </label>
                </div>
                <button className="studio-primary-btn" onClick={handleSaveAction}>
                  <Plus size={14} /> Зарегистрировать действие
                </button>
              </div>
              <div className="extension-list">
                <h3>Action Registry</h3>
                {actions.map((item) => (
                  <div key={item.id} className="extension-item-card">
                    <div>
                      <b>
                        {item.title} <small>({item.id})</small>
                      </b>
                      <p>{item.description}</p>
                      <small>
                        Операция: {item.operation} · {item.builtIn ? 'Встроенное' : 'Пользовательское'}
                      </small>
                    </div>
                    {!item.builtIn && (
                      <button className="danger-icon-btn" onClick={() => removeAction(item.id)}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'components' && (
            <div className="extension-split">
              <div className="extension-form">
                <h3>Новый визуальный компонент</h3>
                <div className="panel-builder-grid compact">
                  <label>
                    Ключ компонента
                    <input value={cmpKey} onChange={(e) => setCmpKey(e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
                  </label>
                  <label>
                    Название
                    <input value={cmpTitle} onChange={(e) => setCmpTitle(e.target.value)} />
                  </label>
                  <label>
                    Категория
                    <input value={cmpCategory} onChange={(e) => setCmpCategory(e.target.value)} />
                  </label>
                  <label>
                    Шаблон отображения
                    <select value={cmpTemplate} onChange={(e) => setCmpTemplate(e.target.value as ComponentTemplateKind)}>
                      <option value="hero">Главный экран (Hero)</option>
                      <option value="features">Сетка преимуществ</option>
                      <option value="text-block">Текстовый блок</option>
                      <option value="cta-banner">CTA-баннер</option>
                      <option value="stats-row">Полоса показателей</option>
                      <option value="custom-card">Универсальная карточка</option>
                    </select>
                  </label>
                  <label>
                    Базовый тип сущности
                    <select value={cmpEntityType} onChange={(e) => setCmpEntityType(e.target.value)}>
                      {entityTypes
                        .filter((t) => t.typeKey === 'block' || !t.builtIn)
                        .map((t) => (
                          <option key={t.typeKey} value={t.typeKey}>
                            {t.title}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Заголовок по умолчанию
                    <input value={cmpDefaultTitle} onChange={(e) => setCmpDefaultTitle(e.target.value)} />
                  </label>
                  <label className="wide">
                    Текст по умолчанию
                    <input value={cmpDefaultSubtitle} onChange={(e) => setCmpDefaultSubtitle(e.target.value)} />
                  </label>
                  <label className="wide">
                    Описание компонента
                    <input value={cmpDesc} onChange={(e) => setCmpDesc(e.target.value)} />
                  </label>
                </div>
                <button className="studio-primary-btn" onClick={handleSaveComponent}>
                  <Plus size={14} /> Зарегистрировать компонент
                </button>
              </div>
              <div className="extension-list">
                <h3>Component Registry</h3>
                {components.map((item) => (
                  <div key={item.id} className="extension-item-card">
                    <div>
                      <b>
                        {item.title} <small>({item.componentKey})</small>
                      </b>
                      <p>{item.description}</p>
                      <small>
                        Шаблон: {item.template} · {item.category} · {item.builtIn ? 'Встроенный' : 'Пользовательский'}
                      </small>
                    </div>
                    {!item.builtIn && (
                      <button className="danger-icon-btn" onClick={() => removeComponent(item.id)}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'panels' && (
            <div className="extension-split">
              <div className="extension-form">
                <PanelBuilder
                  embedded
                  onClose={() => notify('Новый тип панели зарегистрирован в Panel Registry')}
                />
              </div>
              <div className="extension-list">
                <h3>Panel Registry</h3>
                {panelDefinitions.map((item) => (
                  <div key={item.type} className="extension-item-card">
                    <div>
                      <b>
                        {item.title} <small>({item.type})</small>
                      </b>
                      <p>{item.description}</p>
                      <small>
                        Категория: {item.category} · {item.custom ? `Источник: ${item.dataSource}` : 'Встроенная'}
                      </small>
                    </div>
                    {item.custom && (
                      <button className="danger-icon-btn" onClick={() => removePanelDef(item.type)}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
