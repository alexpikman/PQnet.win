import type { PanelDefinition, PanelRegistry } from './panelTypes';

const definitions: PanelDefinition[] = [
  { type: 'structure', title: 'Структура сайта', description: 'Дерево страниц, разделов и меню', icon: 'network', category: 'Контент', singleton: true, defaultSize: { width: 258, height: 600 }, minSize: { width: 190, height: 240 }, capabilities: { movable: true, resizable: true, collapsible: true, closable: false, groupable: true } },
  { type: 'inspector', title: 'Свойства элемента', description: 'Параметры выбранной сущности', icon: 'sliders-horizontal', category: 'Основные', singleton: true, defaultSize: { width: 278, height: 600 }, minSize: { width: 210, height: 240 }, capabilities: { movable: true, resizable: true, collapsible: true, closable: false, groupable: true } },
  { type: 'pages', title: 'Страницы', description: 'Быстрый доступ к страницам проекта', icon: 'files', category: 'Контент', defaultSize: { width: 280, height: 420 }, capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true } },
  { type: 'assets', title: 'Медиатека', description: 'Изображения, файлы и ресурсы', icon: 'images', category: 'Контент', defaultSize: { width: 320, height: 420 }, capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true } },
  { type: 'components', title: 'Компоненты', description: 'Каталог компонентов интерфейса', icon: 'blocks', category: 'Разработка', defaultSize: { width: 300, height: 420 }, capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true } },
  { type: 'activity', title: 'Активность', description: 'События и история изменений', icon: 'activity', category: 'Система', defaultSize: { width: 340, height: 300 }, capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true } },
  { type: 'console', title: 'Консоль', description: 'Системные сообщения и диагностика', icon: 'terminal', category: 'Разработка', defaultSize: { width: 560, height: 260 }, capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true } },
];
export const panelRegistry: PanelRegistry = new Map(definitions.map((definition) => [definition.type, definition]));
export function registerPanel(definition: PanelDefinition): void {
  if (!definition.type.trim()) throw new Error('Panel type is required');
  if (panelRegistry.has(definition.type)) throw new Error(`Panel type "${definition.type}" is already registered`);
  panelRegistry.set(definition.type, definition);
}
export function getPanelDefinition(type: string): PanelDefinition {
  const definition = panelRegistry.get(type);
  if (!definition) throw new Error(`Unknown panel type: ${type}`);
  return definition;
}
export function getPanelDefinitions(): PanelDefinition[] { return [...panelRegistry.values()]; }
