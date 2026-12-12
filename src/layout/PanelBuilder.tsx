import { useState } from 'react';
import { X, Plus, Layers3 } from 'lucide-react';
import type { DockSide, PanelDefinition, PanelParameter } from './panelTypes';
import { usePanelRegistry } from './panelRegistry';
import { useExtensionRegistries } from '../core/extensions';
import { checkPermission } from '../core/permissions';

const docks: DockSide[] = ['left', 'right', 'top', 'bottom', 'center'];

export default function PanelBuilder({ onClose, embedded = false }: { onClose: () => void; embedded?: boolean }) {
  const add = usePanelRegistry((state) => state.add);
  const dataAdapters = useExtensionRegistries((state) => state.dataAdapters);
  const registeredActions = useExtensionRegistries((state) => state.actions);

  const [title, setTitle] = useState('Новая панель');
  const [type, setType] = useState('custom-panel');
  const [category, setCategory] = useState('Пользовательские');
  const [description, setDescription] = useState('Декларативная панель администратора');
  const [dataSource, setDataSource] = useState<string>(dataAdapters[0]?.id ?? 'core.entities');
  const [display, setDisplay] = useState<'list' | 'cards' | 'count'>('list');
  const [params, setParams] = useState(
    '[\n  { "key": "limit", "label": "Количество записей", "type": "number", "defaultValue": 10 }\n]',
  );
  const [selectedActions, setSelectedActions] = useState<string[]>(['refresh']);
  const [allowedDocks, setAllowedDocks] = useState<DockSide[]>(['left', 'right', 'top', 'bottom', 'center']);
  const [singleton, setSingleton] = useState(false);
  const [movable, setMovable] = useState(true);
  const [resizable, setResizable] = useState(true);
  const [collapsible, setCollapsible] = useState(true);
  const [closable, setClosable] = useState(true);
  const [groupable, setGroupable] = useState(true);
  const [width, setWidth] = useState(300);
  const [height, setHeight] = useState(400);
  const [error, setError] = useState('');

  const toggleDock = (dock: DockSide) =>
    setAllowedDocks((items) => (items.includes(dock) ? items.filter((item) => item !== dock) : [...items, dock]));

  const save = () => {
    try {
      const allowed = checkPermission('registry.manage', 'Создание пользовательской панели', { auditSuccess: true });
      if (!allowed) {
        throw new Error('Недостаточно прав для создания типа панели (требуется роль Администратор)');
      }
      const parsed = JSON.parse(params) as PanelParameter[];
      if (
        !Array.isArray(parsed) ||
        parsed.some((item) => !item.key || !item.label || !['text', 'number', 'boolean', 'select'].includes(item.type))
      ) {
        throw new Error('Параметры должны быть массивом объектов с key, label и type');
      }
      if (!title.trim() || !category.trim() || !allowedDocks.length) {
        throw new Error('Заполните название, категорию и выберите хотя бы одну зону размещения');
      }
      const actions = registeredActions
        .filter((item) => selectedActions.includes(item.id))
        .map((item) => ({ id: item.id, label: item.title, handler: item.id }));

      const definition: PanelDefinition = {
        type: type.trim(),
        title: title.trim(),
        description: description.trim(),
        icon: 'layout-panel-left',
        category: category.trim(),
        version: '1.0.0',
        custom: true,
        dataSource,
        display,
        parameters: parsed,
        actions,
        defaultSize: { width, height },
        minSize: { width: 180, height: 120 },
        singleton,
        capabilities: { movable, resizable, collapsible, closable, groupable },
        placement: { allowedDocks, singleton, movable, resizable, collapsible, closable, groupable },
      };
      add(definition);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить определение панели');
    }
  };

  const formContent = (
    <div className={embedded ? 'panel-builder-embedded' : 'panel-builder'}>
      {!embedded && (
        <header>
          <div>
            <span>Конструктор расширений</span>
            <h2>Новый тип панели</h2>
            <p>Подключите любой источник данных из Data Adapter Registry и разрешённые действия.</p>
          </div>
          <button onClick={onClose}>
            <X size={17} />
          </button>
        </header>
      )}
      <div className="panel-builder-grid">
        <label>
          Название
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Системный ID
          <input value={type} onChange={(e) => setType(e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
        </label>
        <label>
          Категория
          <input value={category} onChange={(e) => setCategory(e.target.value)} />
        </label>
        <label>
          Источник данных (Data Adapter)
          <select value={dataSource} onChange={(e) => setDataSource(e.target.value)}>
            {dataAdapters.map((adapter) => (
              <option key={adapter.id} value={adapter.id}>
                {adapter.title} ({adapter.id})
              </option>
            ))}
          </select>
        </label>
        <label className="wide">
          Описание
          <input value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label>
          Представление
          <select value={display} onChange={(e) => setDisplay(e.target.value as typeof display)}>
            <option value="list">Список</option>
            <option value="cards">Карточки</option>
            <option value="count">Счётчик</option>
          </select>
        </label>
        <label>
          Размер по умолчанию
          <div className="panel-builder-size">
            <input type="number" min="180" max="1200" value={width} onChange={(e) => setWidth(Number(e.target.value))} />
            <input type="number" min="120" max="1200" value={height} onChange={(e) => setHeight(Number(e.target.value))} />
          </div>
        </label>
        <label className="wide">
          Параметры панели (JSON-схема)
          <textarea rows={4} value={params} onChange={(e) => setParams(e.target.value)} />
          <small>Поля: key, label, type (text / number / boolean / select), defaultValue, options.</small>
        </label>
        <div className="wide">
          <b>Действия (Action Registry)</b>
          <div className="panel-builder-options">
            {registeredActions.map((action) => (
              <label key={action.id}>
                <input
                  type="checkbox"
                  checked={selectedActions.includes(action.id)}
                  onChange={() =>
                    setSelectedActions((items) =>
                      items.includes(action.id) ? items.filter((id) => id !== action.id) : [...items, action.id],
                    )
                  }
                />
                {action.title}
              </label>
            ))}
          </div>
        </div>
        <div className="wide">
          <b>Разрешённые зоны размещения</b>
          <div className="panel-builder-options">
            {docks.map((dock) => (
              <label key={dock}>
                <input type="checkbox" checked={allowedDocks.includes(dock)} onChange={() => toggleDock(dock)} />
                {dock}
              </label>
            ))}
          </div>
        </div>
        <div className="wide">
          <b>Правила поведения</b>
          <div className="panel-builder-options">
            {(
              [
                ['singleton', 'Только один экземпляр', singleton, setSingleton],
                ['movable', 'Перемещение', movable, setMovable],
                ['resizable', 'Изменение размера', resizable, setResizable],
                ['collapsible', 'Сворачивание', collapsible, setCollapsible],
                ['closable', 'Закрытие', closable, setClosable],
                ['groupable', 'Группировка', groupable, setGroupable],
              ] as const
            ).map(([id, label, value, setter]) => (
              <label key={id}>
                <input type="checkbox" checked={value} onChange={(e) => setter(e.target.checked)} />
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>
      {error && <div className="panel-builder-error">{error}</div>}
      <footer>
        <small>
          <Layers3 size={13} /> Сохраняется в локальном реестре и экспортируется в JSON-пакет
        </small>
        <button onClick={save}>
          <Plus size={15} /> Создать тип панели
        </button>
      </footer>
    </div>
  );

  if (embedded) return formContent;

  return (
    <div
      className="panel-builder-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {formContent}
    </div>
  );
}
