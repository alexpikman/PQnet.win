import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { emitPlatformEvent } from './events';
import type { PermissionKey } from './permissions';

export interface ExtensionFieldSchema {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'url' | 'color' | 'entityRef';
  defaultValue?: string | number | boolean;
  required?: boolean;
  options?: string[];
  description?: string;
}

export interface ExtensionMeta {
  id: string;
  extensionType: 'entity' | 'data-adapter' | 'action' | 'component' | 'panel';
  title: string;
  description: string;
  version: string;
  builtIn?: boolean;
  dependencies?: string[];
  permissions?: PermissionKey[];
  compatibility?: {
    minCoreVersion: number;
    tags?: string[];
  };
  parametersSchema?: ExtensionFieldSchema[];
  settings?: Record<string, unknown>;
}

export interface EntityTypeDefinition extends ExtensionMeta {
  extensionType: 'entity';
  typeKey: string;
  icon: string;
  allowedParents: string[];
  allowedChildren: string[];
  convertibleTo: string[];
  canBeRoot?: boolean;
  fields: ExtensionFieldSchema[];
}

export interface DataAdapterFilterRule {
  field: 'type' | 'status' | 'visible' | 'parentId' | 'name';
  operator: 'equals' | 'notEquals' | 'contains';
  value: string;
}

export interface DataAdapterDefinition extends ExtensionMeta {
  extensionType: 'data-adapter';
  sourceKind: 'entities' | 'workspaces' | 'events' | 'versions' | 'assets' | 'components';
  filters: DataAdapterFilterRule[];
  sortBy?: 'name' | 'version' | 'type' | 'timestamp';
  sortDirection?: 'asc' | 'desc';
  defaultLimit?: number;
}

export type SafeActionOperation =
  | 'select-entity'
  | 'create-entity'
  | 'update-entity-prop'
  | 'toggle-entity-visibility'
  | 'set-canvas-mode'
  | 'publish-draft'
  | 'notify'
  | 'refresh';

export interface ActionDefinition extends ExtensionMeta {
  extensionType: 'action';
  operation: SafeActionOperation;
  targetEntityType?: string;
  targetMode?: 'edit' | 'preview' | 'structure';
  propKey?: string;
  propValue?: string | number | boolean;
  message?: string;
}

export type ComponentTemplateKind =
  | 'hero'
  | 'features'
  | 'text-block'
  | 'cta-banner'
  | 'stats-row'
  | 'button'
  | 'link-card'
  | 'custom-card';

export interface ComponentDefinition extends ExtensionMeta {
  extensionType: 'component';
  componentKey: string;
  entityType: string;
  template: ComponentTemplateKind;
  category: string;
  defaultName: string;
  defaultProperties: Record<string, unknown>;
  fieldBindings: ExtensionFieldSchema[];
}

export const BUILTIN_ENTITY_TYPES: EntityTypeDefinition[] = [
  {
    id: 'entity-site',
    extensionType: 'entity',
    typeKey: 'site',
    title: 'Сайт',
    description: 'Корневой цифровой проект с доменом и общими настройками',
    icon: 'globe',
    version: '1.0.0',
    builtIn: true,
    canBeRoot: true,
    allowedParents: [],
    allowedChildren: ['menu', 'section', 'page'],
    convertibleTo: [],
    permissions: ['entity.edit'],
    compatibility: { minCoreVersion: 1 },
    fields: [
      { key: 'domain', label: 'Домен', type: 'text', defaultValue: 'pqnet.win', required: true },
      { key: 'tagline', label: 'Слоган', type: 'text', defaultValue: 'Управляемая цифровая платформа' },
      { key: 'accentColor', label: 'Акцентный цвет', type: 'color', defaultValue: '#4353ff' },
    ],
  },
  {
    id: 'entity-menu',
    extensionType: 'entity',
    typeKey: 'menu',
    title: 'Меню',
    description: 'Навигационная структура сайта и разделов',
    icon: 'menu',
    version: '1.0.0',
    builtIn: true,
    allowedParents: ['site', 'section'],
    allowedChildren: ['section', 'page', 'link'],
    convertibleTo: ['section'],
    permissions: ['entity.create', 'entity.edit'],
    compatibility: { minCoreVersion: 1 },
    fields: [
      { key: 'placement', label: 'Размещение', type: 'select', options: ['header', 'sidebar', 'footer'], defaultValue: 'header' },
    ],
  },
  {
    id: 'entity-section',
    extensionType: 'entity',
    typeKey: 'section',
    title: 'Раздел',
    description: 'Логический раздел или подраздел платформы',
    icon: 'layers',
    version: '1.0.0',
    builtIn: true,
    allowedParents: ['site', 'menu', 'section'],
    allowedChildren: ['section', 'page', 'link', 'block'],
    convertibleTo: ['menu', 'page'],
    permissions: ['entity.create', 'entity.edit'],
    compatibility: { minCoreVersion: 1 },
    fields: [
      { key: 'slug', label: 'Сегмент пути', type: 'text', defaultValue: 'section' },
      { key: 'summary', label: 'Краткое описание', type: 'textarea', defaultValue: '' },
    ],
  },
  {
    id: 'entity-page',
    extensionType: 'entity',
    typeKey: 'page',
    title: 'Страница',
    description: 'Экран или веб-страница, собираемая из блоков и компонентов',
    icon: 'file-text',
    version: '1.0.0',
    builtIn: true,
    allowedParents: ['site', 'menu', 'section'],
    allowedChildren: ['block', 'button', 'link'],
    convertibleTo: ['section'],
    permissions: ['entity.create', 'entity.edit'],
    compatibility: { minCoreVersion: 1 },
    fields: [
      { key: 'path', label: 'URL-маршрут', type: 'text', defaultValue: '/', required: true },
      { key: 'headline', label: 'Заголовок страницы', type: 'text', defaultValue: '' },
      { key: 'description', label: 'SEO-описание', type: 'textarea', defaultValue: '' },
    ],
  },
  {
    id: 'entity-block',
    extensionType: 'entity',
    typeKey: 'block',
    title: 'Блок',
    description: 'Контентный или функциональный блок внутри страницы',
    icon: 'blocks',
    version: '1.0.0',
    builtIn: true,
    allowedParents: ['page', 'section', 'block'],
    allowedChildren: ['block', 'button', 'link'],
    convertibleTo: [],
    permissions: ['entity.create', 'entity.edit'],
    compatibility: { minCoreVersion: 1 },
    fields: [
      {
        key: 'variant',
        label: 'Шаблон блока',
        type: 'select',
        options: ['hero', 'features', 'text-block', 'cta-banner', 'stats-row', 'custom-card'],
        defaultValue: 'text-block',
      },
      { key: 'kicker', label: 'Надзаголовок', type: 'text', defaultValue: '' },
      { key: 'title', label: 'Заголовок', type: 'text', defaultValue: 'Новый блок' },
      { key: 'subtitle', label: 'Текст описания', type: 'textarea', defaultValue: '' },
      { key: 'surface', label: 'Поверхность', type: 'select', options: ['pearl', 'contrast', 'glass'], defaultValue: 'pearl' },
      { key: 'imageUrl', label: 'Медиа-ресурс', type: 'text', defaultValue: '' },
    ],
  },
  {
    id: 'entity-button',
    extensionType: 'entity',
    typeKey: 'button',
    title: 'Кнопка',
    description: 'Интерактивная кнопка действия или перехода',
    icon: 'mouse-pointer-click',
    version: '1.0.0',
    builtIn: true,
    allowedParents: ['block', 'page', 'menu'],
    allowedChildren: [],
    convertibleTo: ['link'],
    permissions: ['entity.create', 'entity.edit'],
    compatibility: { minCoreVersion: 1 },
    fields: [
      { key: 'label', label: 'Текст кнопки', type: 'text', defaultValue: 'Действие', required: true },
      { key: 'tone', label: 'Стиль', type: 'select', options: ['primary', 'secondary', 'ghost'], defaultValue: 'primary' },
      { key: 'targetEntityId', label: 'Целевая страница', type: 'entityRef', defaultValue: '' },
      { key: 'href', label: 'Внешний URL / путь', type: 'url', defaultValue: '/' },
    ],
  },
  {
    id: 'entity-link',
    extensionType: 'entity',
    typeKey: 'link',
    title: 'Ссылка',
    description: 'Навигационная ссылка на внутреннюю страницу или внешний ресурс',
    icon: 'link',
    version: '1.0.0',
    builtIn: true,
    allowedParents: ['menu', 'section', 'page', 'block'],
    allowedChildren: [],
    convertibleTo: ['button'],
    permissions: ['entity.create', 'entity.edit'],
    compatibility: { minCoreVersion: 1 },
    fields: [
      { key: 'label', label: 'Текст ссылки', type: 'text', defaultValue: 'Перейти', required: true },
      { key: 'targetEntityId', label: 'Внутренняя сущность', type: 'entityRef', defaultValue: '' },
      { key: 'href', label: 'URL', type: 'url', defaultValue: '/' },
    ],
  },
];

export const BUILTIN_DATA_ADAPTERS: DataAdapterDefinition[] = [
  {
    id: 'core.entities',
    extensionType: 'data-adapter',
    title: 'Все сущности ядра',
    description: 'Полный реестр типизированных объектов текущего черновика',
    version: '1.0.0',
    builtIn: true,
    sourceKind: 'entities',
    filters: [],
    sortBy: 'name',
    sortDirection: 'asc',
    defaultLimit: 25,
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'core.pages',
    extensionType: 'data-adapter',
    title: 'Страницы проекта',
    description: 'Фильтрованная выборка страниц из модели ядра',
    version: '1.0.0',
    builtIn: true,
    sourceKind: 'entities',
    filters: [{ field: 'type', operator: 'equals', value: 'page' }],
    sortBy: 'name',
    sortDirection: 'asc',
    defaultLimit: 20,
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'core.blocks',
    extensionType: 'data-adapter',
    title: 'Блоки и компоненты',
    description: 'Все визуальные блоки и интерактивные элементы на страницах',
    version: '1.0.0',
    builtIn: true,
    sourceKind: 'entities',
    filters: [{ field: 'type', operator: 'equals', value: 'block' }],
    sortBy: 'name',
    sortDirection: 'asc',
    defaultLimit: 20,
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'workspace.panels',
    extensionType: 'data-adapter',
    title: 'Панели рабочего пространства',
    description: 'Активные панели и их зоны размещения в Workspace Engine',
    version: '1.0.0',
    builtIn: true,
    sourceKind: 'workspaces',
    filters: [],
    defaultLimit: 20,
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'system.events',
    extensionType: 'data-adapter',
    title: 'События системы',
    description: 'Поток событий Event Engine в реальном времени',
    version: '1.0.0',
    builtIn: true,
    sourceKind: 'events',
    filters: [],
    sortBy: 'timestamp',
    sortDirection: 'desc',
    defaultLimit: 20,
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'system.versions',
    extensionType: 'data-adapter',
    title: 'Релизы и версии',
    description: 'Опубликованные снимки и история версий платформы',
    version: '1.0.0',
    builtIn: true,
    sourceKind: 'versions',
    filters: [],
    defaultLimit: 15,
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'system.status',
    extensionType: 'data-adapter',
    title: 'Состояние подсистем',
    description: 'Список активных подсистем ядра и расширений',
    version: '1.0.0',
    builtIn: true,
    sourceKind: 'components',
    filters: [],
    defaultLimit: 15,
    compatibility: { minCoreVersion: 1 },
  },
];

export const BUILTIN_ACTIONS: ActionDefinition[] = [
  {
    id: 'select-entity',
    extensionType: 'action',
    title: 'Открыть сущность',
    description: 'Выбрать сущность в структуре и открыть её свойства в инспекторе',
    version: '1.0.0',
    builtIn: true,
    operation: 'select-entity',
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'create-page',
    extensionType: 'action',
    title: 'Создать страницу',
    description: 'Добавить новую страницу в выбранный раздел или сайт',
    version: '1.0.0',
    builtIn: true,
    operation: 'create-entity',
    targetEntityType: 'page',
    permissions: ['entity.create'],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'create-block',
    extensionType: 'action',
    title: 'Добавить блок',
    description: 'Создать новый контентный блок на текущей странице',
    version: '1.0.0',
    builtIn: true,
    operation: 'create-entity',
    targetEntityType: 'block',
    permissions: ['entity.create'],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'toggle-visibility',
    extensionType: 'action',
    title: 'Переключить видимость',
    description: 'Скрыть или показать выбранную сущность на холсте',
    version: '1.0.0',
    builtIn: true,
    operation: 'toggle-entity-visibility',
    permissions: ['entity.edit'],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'publish-draft',
    extensionType: 'action',
    title: 'Опубликовать изменения',
    description: 'Выполнить проверку совместимости и обновить публичную версию',
    version: '1.0.0',
    builtIn: true,
    operation: 'publish-draft',
    permissions: ['publish.release'],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'refresh',
    extensionType: 'action',
    title: 'Обновить данные',
    description: 'Принудительно перечитать данные источника и зафиксировать событие',
    version: '1.0.0',
    builtIn: true,
    operation: 'refresh',
    compatibility: { minCoreVersion: 1 },
  },
];

export const BUILTIN_COMPONENTS: ComponentDefinition[] = [
  {
    id: 'comp-hero',
    extensionType: 'component',
    componentKey: 'hero',
    entityType: 'block',
    template: 'hero',
    category: 'Секции',
    title: 'Главный экран (Hero)',
    description: 'Выразительная стартовая секция с заголовком, описанием и точками входа',
    version: '1.0.0',
    builtIn: true,
    defaultName: 'Первый экран',
    defaultProperties: {
      variant: 'hero',
      kicker: 'Единая цифровая среда',
      title: 'Всё начинается с одного ядра.',
      subtitle: 'PQnet объединяет инструменты, сервисы и цифровые продукты в единую гибкую экосистему.',
      surface: 'contrast',
    },
    fieldBindings: [
      { key: 'kicker', label: 'Надзаголовок', type: 'text' },
      { key: 'title', label: 'Заголовок', type: 'text', required: true },
      { key: 'subtitle', label: 'Подзаголовок', type: 'textarea' },
      { key: 'surface', label: 'Фон', type: 'select', options: ['pearl', 'contrast', 'glass'] },
    ],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'comp-features',
    extensionType: 'component',
    componentKey: 'features',
    entityType: 'block',
    template: 'features',
    category: 'Секции',
    title: 'Сетка преимуществ',
    description: 'Трёхколоночный блок ключевых тезисов платформы',
    version: '1.0.0',
    builtIn: true,
    defaultName: 'Возможности',
    defaultProperties: {
      variant: 'features',
      kicker: 'Архитектура',
      title: 'Единая основа, свободная структура и контроль',
      subtitle: '01. Единая основа · 02. Свободная структура · 03. Всё под контролем',
      surface: 'pearl',
    },
    fieldBindings: [
      { key: 'kicker', label: 'Рубрика', type: 'text' },
      { key: 'title', label: 'Заголовок', type: 'text' },
      { key: 'subtitle', label: 'Тезисы (через ·)', type: 'textarea' },
    ],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'comp-text',
    extensionType: 'component',
    componentKey: 'text-block',
    entityType: 'block',
    template: 'text-block',
    category: 'Контент',
    title: 'Текстовая секция',
    description: 'Редакционный блок с заголовком, текстом и опциональным медиа',
    version: '1.0.0',
    builtIn: true,
    defaultName: 'Текстовый блок',
    defaultProperties: {
      variant: 'text-block',
      kicker: 'Раздел',
      title: 'Новый текстовый блок',
      subtitle: 'Редактируйте содержимое напрямую через инспектор свойств.',
      surface: 'pearl',
    },
    fieldBindings: [
      { key: 'kicker', label: 'Рубрика', type: 'text' },
      { key: 'title', label: 'Заголовок', type: 'text' },
      { key: 'subtitle', label: 'Текст', type: 'textarea' },
    ],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'comp-cta',
    extensionType: 'component',
    componentKey: 'cta-banner',
    entityType: 'block',
    template: 'cta-banner',
    category: 'Конверсия',
    title: 'Призыв к действию (CTA)',
    description: 'Акцентная панель с заголовком и кнопкой перехода',
    version: '1.0.0',
    builtIn: true,
    defaultName: 'CTA-блок',
    defaultProperties: {
      variant: 'cta-banner',
      kicker: 'Следующий шаг',
      title: 'Соберите собственную цифровую среду',
      subtitle: 'Подключайте новые сущности, панели и источники данных без переписывания кода.',
      surface: 'glass',
    },
    fieldBindings: [
      { key: 'kicker', label: 'Рубрика', type: 'text' },
      { key: 'title', label: 'Заголовок', type: 'text' },
      { key: 'subtitle', label: 'Описание', type: 'textarea' },
    ],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'comp-stats',
    extensionType: 'component',
    componentKey: 'stats-row',
    entityType: 'block',
    template: 'stats-row',
    category: 'Данные',
    title: 'Полоса показателей',
    description: 'Компактный ряд ключевых характеристик проекта',
    version: '1.0.0',
    builtIn: true,
    defaultName: 'Ключевые параметры',
    defaultProperties: {
      variant: 'stats-row',
      kicker: 'Платформа',
      title: 'Архитектура в цифрах',
      subtitle: '1 ядро · 5 реестров расширений · 3 режима студии',
      surface: 'pearl',
    },
    fieldBindings: [
      { key: 'title', label: 'Заголовок', type: 'text' },
      { key: 'subtitle', label: 'Показатели (через ·)', type: 'text' },
    ],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'comp-button',
    extensionType: 'component',
    componentKey: 'button',
    entityType: 'button',
    template: 'button',
    category: 'Интерактив',
    title: 'Кнопка действия',
    description: 'Кнопка с привязкой к странице или внешней ссылке',
    version: '1.0.0',
    builtIn: true,
    defaultName: 'Новая кнопка',
    defaultProperties: {
      label: 'Подробнее',
      tone: 'primary',
      href: '/about',
    },
    fieldBindings: [
      { key: 'label', label: 'Текст', type: 'text', required: true },
      { key: 'tone', label: 'Стиль', type: 'select', options: ['primary', 'secondary', 'ghost'] },
    ],
    compatibility: { minCoreVersion: 1 },
  },
  {
    id: 'comp-link',
    extensionType: 'component',
    componentKey: 'link-card',
    entityType: 'link',
    template: 'link-card',
    category: 'Навигация',
    title: 'Навигационная ссылка',
    description: 'Ссылка в меню или внутри блока страницы',
    version: '1.0.0',
    builtIn: true,
    defaultName: 'Новая ссылка',
    defaultProperties: {
      label: 'Перейти',
      href: '/',
    },
    fieldBindings: [
      { key: 'label', label: 'Текст', type: 'text', required: true },
      { key: 'href', label: 'URL', type: 'url' },
    ],
    compatibility: { minCoreVersion: 1 },
  },
];

interface ExtensionRegistriesState {
  entityTypes: EntityTypeDefinition[];
  dataAdapters: DataAdapterDefinition[];
  actions: ActionDefinition[];
  components: ComponentDefinition[];

  registerEntityType: (def: EntityTypeDefinition) => void;
  removeEntityType: (typeKey: string) => void;

  registerDataAdapter: (def: DataAdapterDefinition) => void;
  removeDataAdapter: (id: string) => void;

  registerAction: (def: ActionDefinition) => void;
  removeAction: (id: string) => void;

  registerComponent: (def: ComponentDefinition) => void;
  removeComponent: (id: string) => void;

  replaceCustomExtensions: (payload: {
    entityTypes?: EntityTypeDefinition[];
    dataAdapters?: DataAdapterDefinition[];
    actions?: ActionDefinition[];
    components?: ComponentDefinition[];
  }) => void;
}

const VALID_ID = /^[a-z][a-z0-9._-]{1,48}$/;

export const useExtensionRegistries = create<ExtensionRegistriesState>()(
  persist(
    (set, get) => ({
      entityTypes: BUILTIN_ENTITY_TYPES,
      dataAdapters: BUILTIN_DATA_ADAPTERS,
      actions: BUILTIN_ACTIONS,
      components: BUILTIN_COMPONENTS,

      registerEntityType: (def) => {
        if (!VALID_ID.test(def.typeKey)) {
          throw new Error('Системный ключ типа должен состоять из латиницы, цифр и дефиса');
        }
        if (get().entityTypes.some((item) => item.typeKey === def.typeKey)) {
          throw new Error(`Тип сущности «${def.typeKey}» уже зарегистрирован`);
        }
        set((state) => ({ entityTypes: [...state.entityTypes, def] }));
        emitPlatformEvent('registry', 'registry.entityTypeAdded', `Зарегистрирован тип сущности «${def.title}» (${def.typeKey})`, 'success');
      },
      removeEntityType: (typeKey) => {
        set((state) => ({
          entityTypes: state.entityTypes.filter((item) => item.builtIn || item.typeKey !== typeKey),
        }));
        emitPlatformEvent('registry', 'registry.entityTypeRemoved', `Удалён пользовательский тип сущности «${typeKey}»`, 'info');
      },

      registerDataAdapter: (def) => {
        if (!VALID_ID.test(def.id)) {
          throw new Error('ID источника данных должен начинаться с буквы и содержать латиницу, цифры, точку или дефис');
        }
        if (get().dataAdapters.some((item) => item.id === def.id)) {
          throw new Error(`Источник данных «${def.id}» уже существует`);
        }
        set((state) => ({ dataAdapters: [...state.dataAdapters, def] }));
        emitPlatformEvent('registry', 'registry.dataAdapterAdded', `Подключён источник данных «${def.title}» (${def.id})`, 'success');
      },
      removeDataAdapter: (id) => {
        set((state) => ({
          dataAdapters: state.dataAdapters.filter((item) => item.builtIn || item.id !== id),
        }));
        emitPlatformEvent('registry', 'registry.dataAdapterRemoved', `Удалён источник данных «${id}»`, 'info');
      },

      registerAction: (def) => {
        if (!VALID_ID.test(def.id)) {
          throw new Error('ID действия должен начинаться с буквы и содержать латиницу, цифры и дефис');
        }
        if (get().actions.some((item) => item.id === def.id)) {
          throw new Error(`Действие «${def.id}» уже зарегистрировано`);
        }
        set((state) => ({ actions: [...state.actions, def] }));
        emitPlatformEvent('registry', 'registry.actionAdded', `Зарегистрировано действие «${def.title}» (${def.id})`, 'success');
      },
      removeAction: (id) => {
        set((state) => ({
          actions: state.actions.filter((item) => item.builtIn || item.id !== id),
        }));
        emitPlatformEvent('registry', 'registry.actionRemoved', `Удалено действие «${id}»`, 'info');
      },

      registerComponent: (def) => {
        if (!VALID_ID.test(def.componentKey)) {
          throw new Error('Ключ компонента должен содержать только латиницу, цифры и дефис');
        }
        if (get().components.some((item) => item.componentKey === def.componentKey)) {
          throw new Error(`Компонент «${def.componentKey}» уже существует`);
        }
        set((state) => ({ components: [...state.components, def] }));
        emitPlatformEvent('registry', 'registry.componentAdded', `Зарегистрирован компонент «${def.title}»`, 'success');
      },
      removeComponent: (id) => {
        set((state) => ({
          components: state.components.filter((item) => item.builtIn || item.id !== id),
        }));
        emitPlatformEvent('registry', 'registry.componentRemoved', `Удалён компонент «${id}»`, 'info');
      },

      replaceCustomExtensions: ({ entityTypes = [], dataAdapters = [], actions = [], components = [] }) => {
        const customEntities = entityTypes.filter((item) => !item.builtIn);
        const customAdapters = dataAdapters.filter((item) => !item.builtIn);
        const customActions = actions.filter((item) => !item.builtIn);
        const customComponents = components.filter((item) => !item.builtIn);
        set({
          entityTypes: [...BUILTIN_ENTITY_TYPES, ...customEntities],
          dataAdapters: [...BUILTIN_DATA_ADAPTERS, ...customAdapters],
          actions: [...BUILTIN_ACTIONS, ...customActions],
          components: [...BUILTIN_COMPONENTS, ...customComponents],
        });
      },
    }),
    {
      name: 'pqnet-extension-registries-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      migrate: (persisted) => {
        const data = persisted as Partial<ExtensionRegistriesState> | undefined;
        if (!data) return undefined as never;
        const merge = <T extends { id: string; builtIn?: boolean }>(builtins: T[], saved?: T[]) => {
          const custom = (saved ?? []).filter((item) => !item.builtIn && !builtins.some((b) => b.id === item.id));
          return [...builtins, ...custom];
        };
        return {
          ...data,
          entityTypes: merge(BUILTIN_ENTITY_TYPES, data.entityTypes),
          dataAdapters: merge(BUILTIN_DATA_ADAPTERS, data.dataAdapters),
          actions: merge(BUILTIN_ACTIONS, data.actions),
          components: merge(BUILTIN_COMPONENTS, data.components),
        };
      },
    },
  ),
);
