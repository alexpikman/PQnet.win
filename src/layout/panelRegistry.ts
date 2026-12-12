import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PanelDefinition } from './panelTypes';
import { emitPlatformEvent } from '../core/events';

const builtins: PanelDefinition[] = [
  {
    type: 'structure',
    title: 'Структура сайта',
    description: 'Дерево страниц, разделов, меню и блоков',
    icon: 'network',
    category: 'Контент',
    version: '2.0.0',
    singleton: true,
    defaultSize: { width: 268, height: 600 },
    minSize: { width: 210, height: 240 },
    capabilities: { movable: true, resizable: true, collapsible: true, closable: false, groupable: true },
  },
  {
    type: 'inspector',
    title: 'Свойства элемента',
    description: 'Динамический редактор параметров и связей сущности',
    icon: 'sliders-horizontal',
    category: 'Основные',
    version: '2.0.0',
    singleton: true,
    defaultSize: { width: 292, height: 600 },
    minSize: { width: 230, height: 240 },
    capabilities: { movable: true, resizable: true, collapsible: true, closable: false, groupable: true },
  },
  {
    type: 'pages',
    title: 'Страницы',
    description: 'Быстрый доступ к страницам и маршрутам проекта',
    icon: 'files',
    category: 'Контент',
    version: '2.0.0',
    defaultSize: { width: 280, height: 420 },
    capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true },
  },
  {
    type: 'assets',
    title: 'Медиатека',
    description: 'Фоны, паттерны и загруженные изображения',
    icon: 'images',
    category: 'Контент',
    version: '2.0.0',
    defaultSize: { width: 300, height: 420 },
    capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true },
  },
  {
    type: 'components',
    title: 'Компоненты',
    description: 'Каталог визуальных блоков и элементов интерфейса',
    icon: 'blocks',
    category: 'Конструктор',
    version: '2.0.0',
    defaultSize: { width: 280, height: 420 },
    capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true },
  },
  {
    type: 'activity',
    title: 'Активность и события',
    description: 'Живая лента событий Event Engine',
    icon: 'activity',
    category: 'Система',
    version: '2.0.0',
    defaultSize: { width: 520, height: 185 },
    minSize: { width: 240, height: 120 },
    capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true },
  },
  {
    type: 'console',
    title: 'Диагностика',
    description: 'Проверка совместимости схем, связей и ошибок',
    icon: 'terminal',
    category: 'Система',
    version: '2.0.0',
    defaultSize: { width: 520, height: 185 },
    minSize: { width: 240, height: 120 },
    capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true },
  },
  {
    type: 'versions',
    title: 'Версии и откат',
    description: 'Сравнение черновика с публикацией и история релизов',
    icon: 'history',
    category: 'Публикация',
    version: '2.0.0',
    defaultSize: { width: 520, height: 185 },
    minSize: { width: 240, height: 120 },
    capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true },
  },
];

interface RegistryState {
  definitions: PanelDefinition[];
  add: (definition: PanelDefinition) => void;
  remove: (type: string) => void;
  replaceCustomPanels: (panels: PanelDefinition[]) => void;
}

export const usePanelRegistry = create<RegistryState>()(
  persist(
    (set, get) => ({
      definitions: builtins,
      add: (definition) => {
        if (!/^[a-z][a-z0-9-]{1,39}$/.test(definition.type)) {
          throw new Error('ID панели: только латиница, цифры и дефис, начиная с буквы');
        }
        if (get().definitions.some((item) => item.type === definition.type)) {
          throw new Error(`Тип панели «${definition.type}» уже существует`);
        }
        set((state) => ({ definitions: [...state.definitions, definition] }));
        emitPlatformEvent('registry', 'panel.registered', `Создан тип панели «${definition.title}»`, 'success');
      },
      remove: (type) => {
        set((state) => ({
          definitions: state.definitions.filter((item) => item.type !== type || !item.custom),
        }));
        emitPlatformEvent('registry', 'panel.removed', `Удалён пользовательский тип панели «${type}»`, 'info');
      },
      replaceCustomPanels: (panels) => {
        const custom = panels.filter((item) => item.custom && !builtins.some((b) => b.type === item.type));
        set({ definitions: [...builtins, ...custom] });
      },
    }),
    {
      name: 'pqnet-panel-registry-v1',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      migrate: (persisted) => {
        const data = persisted as Partial<RegistryState> | undefined;
        const custom = (data?.definitions ?? []).filter((item) => item.custom && !builtins.some((b) => b.type === item.type));
        return { definitions: [...builtins, ...custom] };
      },
    },
  ),
);

export const panelRegistry = new Map<string, PanelDefinition>(builtins.map((item) => [item.type, item]));

export function getPanelDefinition(type: string): PanelDefinition {
  const definition = usePanelRegistry.getState().definitions.find((item) => item.type === type);
  if (!definition) throw new Error(`Unknown panel type: ${type}`);
  return definition;
}

export function getPanelDefinitions(): PanelDefinition[] {
  return usePanelRegistry.getState().definitions;
}

export function registerPanel(definition: PanelDefinition): void {
  usePanelRegistry.getState().add(definition);
}
