import { z } from 'zod';

export type BuiltinEntityType = 'site' | 'menu' | 'section' | 'page' | 'block' | 'button' | 'link';
export type EntityType = BuiltinEntityType | (string & {});
export type EntityLifecycleStatus = 'draft' | 'published' | 'archived';

export const EntitySchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  name: z.string().min(1),
  parentId: z.string().nullable(),
  childIds: z.array(z.string()).default([]),
  properties: z.record(z.unknown()).default({}),
  visible: z.boolean().default(true),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  version: z.number().int().positive().default(1),
});

export type Entity = z.infer<typeof EntitySchema>;

export interface CoreSnapshot {
  schemaVersion: number;
  entities: Record<string, Entity>;
  rootIds: string[];
  revision: number;
  updatedAt: string;
}

export type CoreCommand =
  | { type: 'entity.rename'; entityId: string; name: string }
  | { type: 'entity.update'; entityId: string; properties: Record<string, unknown> }
  | { type: 'entity.toggleVisibility'; entityId: string }
  | { type: 'entity.move'; entityId: string; parentId: string | null; index?: number }
  | { type: 'entity.reorder'; entityId: string; direction: 'up' | 'down' }
  | { type: 'entity.changeType'; entityId: string; targetType: string }
  | { type: 'entity.create'; entity: Entity; index?: number }
  | { type: 'entity.duplicate'; entityId: string; newId: string }
  | { type: 'entity.archive'; entityId: string }
  | { type: 'entity.restore'; entityId: string }
  | { type: 'entity.delete'; entityId: string };

export function createInitialSnapshot(): CoreSnapshot {
  const rows: Entity[] = [
    {
      id: 'site-main',
      type: 'site',
      name: 'PQnet',
      parentId: null,
      childIds: ['menu-main', 'page-home'],
      properties: {
        domain: 'pqnet.win',
        tagline: 'Управляемая цифровая платформа',
        accentColor: '#4353ff',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'menu-main',
      type: 'menu',
      name: 'Главное меню',
      parentId: 'site-main',
      childIds: ['section-platform', 'section-company', 'link-docs'],
      properties: { placement: 'header' },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'section-platform',
      type: 'section',
      name: 'Платформа',
      parentId: 'menu-main',
      childIds: ['page-studio'],
      properties: { slug: 'platform', summary: 'Единое ядро, реестры и рабочие пространства' },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'section-company',
      type: 'section',
      name: 'О проекте',
      parentId: 'menu-main',
      childIds: ['page-about'],
      properties: { slug: 'about', summary: 'Архитектура и направление развития PQnet.win' },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'link-docs',
      type: 'link',
      name: 'Архитектура',
      parentId: 'menu-main',
      childIds: [],
      properties: { label: 'Архитектура', targetEntityId: 'page-about', href: '/about' },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'page-home',
      type: 'page',
      name: 'Главная',
      parentId: 'site-main',
      childIds: ['block-hero', 'block-features', 'block-cta'],
      properties: {
        path: '/',
        headline: 'PQnet — цифровая платформа вокруг одного ядра',
        description: 'Стартовая страница экосистемы PQnet.win',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'page-studio',
      type: 'page',
      name: 'PQnet Studio',
      parentId: 'section-platform',
      childIds: ['block-studio-intro', 'block-studio-stats'],
      properties: {
        path: '/studio',
        headline: 'Рабочая среда PQnet Studio',
        description: 'Гибридные панели, реестры расширений и конструктор',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'page-about',
      type: 'page',
      name: 'О проекте',
      parentId: 'section-company',
      childIds: ['block-about-core'],
      properties: {
        path: '/about',
        headline: 'Единое ядро и динамическая структура',
        description: 'Как устроена типизированная модель и система расширений PQnet',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'block-hero',
      type: 'block',
      name: 'Первый экран',
      parentId: 'page-home',
      childIds: ['button-start', 'button-more'],
      properties: {
        variant: 'hero',
        kicker: 'Единая цифровая среда',
        title: 'Всё начинается с одного ядра.',
        subtitle:
          'PQnet объединяет инструменты, сервисы и цифровые продукты в единую гибкую экосистему без жёстких шаблонов.',
        surface: 'contrast',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'block-features',
      type: 'block',
      name: 'Возможности',
      parentId: 'page-home',
      childIds: [],
      properties: {
        variant: 'features',
        kicker: 'Три опоры архитектуры',
        title: 'Единая основа, свободная структура и полный контроль',
        subtitle:
          '01. Единое ядро для всей цифровой инфраструктуры · 02. Динамическая перестройка без правки кода · 03. Версии, предпросмотр и безопасный откат',
        surface: 'pearl',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'block-cta',
      type: 'block',
      name: 'Точка входа',
      parentId: 'page-home',
      childIds: ['button-open-studio'],
      properties: {
        variant: 'cta-banner',
        kicker: 'Конструктор платформы',
        title: 'Создавайте собственные типы, панели и страницы',
        subtitle: 'Подключайте декларативные источники данных и действия через встроенный центр расширений.',
        surface: 'glass',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'button-start',
      type: 'button',
      name: 'Исследовать платформу',
      parentId: 'block-hero',
      childIds: [],
      properties: { label: 'Исследовать платформу', tone: 'primary', targetEntityId: 'page-studio', href: '/studio' },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'button-more',
      type: 'button',
      name: 'О системе',
      parentId: 'block-hero',
      childIds: [],
      properties: { label: 'Узнать больше', tone: 'secondary', targetEntityId: 'page-about', href: '/about' },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'button-open-studio',
      type: 'button',
      name: 'Перейти в Studio',
      parentId: 'block-cta',
      childIds: [],
      properties: { label: 'Открыть Studio', tone: 'primary', targetEntityId: 'page-studio', href: '/studio' },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'block-studio-intro',
      type: 'block',
      name: 'Обзор Studio',
      parentId: 'page-studio',
      childIds: [],
      properties: {
        variant: 'text-block',
        kicker: 'Гибридное пространство',
        title: 'Панели, вкладки и доки под вашу задачу',
        subtitle: 'Перемещайте панели между доками, объединяйте их во вкладки и подключайте собственные адаптеры данных.',
        surface: 'pearl',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'block-studio-stats',
      type: 'block',
      name: 'Метрики архитектуры',
      parentId: 'page-studio',
      childIds: [],
      properties: {
        variant: 'stats-row',
        kicker: 'Состав ядра',
        title: 'Инструменты управления системой',
        subtitle: '5 реестров расширений · Версионный откат · JSON-экспорт платформы',
        surface: 'glass',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
    {
      id: 'block-about-core',
      type: 'block',
      name: 'Философия ядра',
      parentId: 'page-about',
      childIds: [],
      properties: {
        variant: 'text-block',
        kicker: 'Принцип PQnet',
        title: 'Одна модель для редактора и публикации',
        subtitle: 'Любое изменение проходит проверку совместимости схем и связей до публикации.',
        surface: 'pearl',
      },
      visible: true,
      status: 'draft',
      version: 1,
    },
  ];
  return {
    schemaVersion: 2,
    entities: Object.fromEntries(rows.map((entity) => [entity.id, entity])),
    rootIds: ['site-main'],
    revision: 1,
    updatedAt: new Date().toISOString(),
  };
}

function markEntityDirty(entity: Entity): void {
  entity.version += 1;
  if (entity.status === 'published') {
    entity.status = 'draft';
  }
}

function cloneSubtree(
  entities: Record<string, Entity>,
  sourceId: string,
  newParentId: string | null,
  forcedRootId?: string,
): string {
  const source = entities[sourceId];
  if (!source) throw new Error('Сущность для дублирования не найдена');
  const nextId = forcedRootId ?? `${source.type}-${Math.random().toString(36).slice(2, 8)}`;
  const clonedChildren = source.childIds
    .filter((childId) => Boolean(entities[childId]))
    .map((childId) => cloneSubtree(entities, childId, nextId));

  entities[nextId] = {
    ...structuredClone(source),
    id: nextId,
    name: forcedRootId ? `${source.name} (копия)` : source.name,
    parentId: newParentId,
    childIds: clonedChildren,
    status: 'draft',
    version: 1,
  };
  return nextId;
}

export function applyCommand(snapshot: CoreSnapshot, command: CoreCommand): CoreSnapshot {
  const entities = structuredClone(snapshot.entities);
  const roots = [...snapshot.rootIds];

  switch (command.type) {
    case 'entity.rename': {
      const entity = entities[command.entityId];
      if (!entity) throw new Error('Сущность не найдена');
      entity.name = command.name.trim() || entity.name;
      markEntityDirty(entity);
      break;
    }
    case 'entity.update': {
      const entity = entities[command.entityId];
      if (!entity) throw new Error('Сущность не найдена');
      entity.properties = { ...entity.properties, ...command.properties };
      markEntityDirty(entity);
      break;
    }
    case 'entity.toggleVisibility': {
      const entity = entities[command.entityId];
      if (!entity) throw new Error('Сущность не найдена');
      entity.visible = entity.visible === false ? true : false;
      markEntityDirty(entity);
      break;
    }
    case 'entity.changeType': {
      const entity = entities[command.entityId];
      if (!entity) throw new Error('Сущность не найдена');
      entity.type = command.targetType;
      markEntityDirty(entity);
      break;
    }
    case 'entity.archive': {
      const entity = entities[command.entityId];
      if (!entity) throw new Error('Сущность не найдена');
      if (roots.includes(entity.id)) throw new Error('Нельзя архивировать корневой сайт');
      entity.status = 'archived';
      entity.visible = false;
      entity.version += 1;
      break;
    }
    case 'entity.restore': {
      const entity = entities[command.entityId];
      if (!entity) throw new Error('Сущность не найдена');
      entity.status = 'draft';
      entity.visible = true;
      entity.version += 1;
      break;
    }
    case 'entity.create': {
      if (entities[command.entity.id]) throw new Error('Сущность с таким ID уже существует');
      entities[command.entity.id] = {
        ...command.entity,
        status: 'draft',
        visible: command.entity.visible ?? true,
      };
      if (command.entity.parentId) {
        const parent = entities[command.entity.parentId];
        if (!parent) throw new Error('Родительская сущность не найдена');
        const nextChildren = [...parent.childIds];
        if (typeof command.index === 'number' && command.index >= 0 && command.index <= nextChildren.length) {
          nextChildren.splice(command.index, 0, command.entity.id);
        } else {
          nextChildren.push(command.entity.id);
        }
        parent.childIds = nextChildren;
        markEntityDirty(parent);
      } else {
        roots.push(command.entity.id);
      }
      break;
    }
    case 'entity.duplicate': {
      const source = entities[command.entityId];
      if (!source) throw new Error('Сущность не найдена');
      const createdId = cloneSubtree(entities, command.entityId, source.parentId, command.newId);
      if (source.parentId && entities[source.parentId]) {
        const parent = entities[source.parentId];
        const idx = parent.childIds.indexOf(source.id);
        const next = [...parent.childIds];
        next.splice(idx >= 0 ? idx + 1 : next.length, 0, createdId);
        parent.childIds = next;
        markEntityDirty(parent);
      } else {
        roots.push(createdId);
      }
      break;
    }
    case 'entity.delete': {
      const target = entities[command.entityId];
      if (!target) throw new Error('Сущность не найдена');
      const remove = (id: string): void => {
        const item = entities[id];
        if (!item) return;
        item.childIds.forEach(remove);
        delete entities[id];
      };
      remove(command.entityId);
      if (target.parentId && entities[target.parentId]) {
        const parent = entities[target.parentId];
        parent.childIds = parent.childIds.filter((id) => id !== command.entityId);
        markEntityDirty(parent);
      }
      const rootIdx = roots.indexOf(command.entityId);
      if (rootIdx >= 0) roots.splice(rootIdx, 1);
      break;
    }
    case 'entity.reorder': {
      const entity = entities[command.entityId];
      if (!entity) throw new Error('Сущность не найдена');
      const list = entity.parentId && entities[entity.parentId] ? entities[entity.parentId].childIds : roots;
      const idx = list.indexOf(entity.id);
      if (idx < 0) break;
      const nextIdx = command.direction === 'up' ? idx - 1 : idx + 1;
      if (nextIdx < 0 || nextIdx >= list.length) break;
      const updated = [...list];
      const [moved] = updated.splice(idx, 1);
      updated.splice(nextIdx, 0, moved);
      if (entity.parentId && entities[entity.parentId]) {
        entities[entity.parentId].childIds = updated;
        markEntityDirty(entities[entity.parentId]);
      } else {
        roots.splice(0, roots.length, ...updated);
      }
      markEntityDirty(entity);
      break;
    }
    case 'entity.move': {
      const entity = entities[command.entityId];
      if (!entity) throw new Error('Сущность не найдена');
      let ancestor = command.parentId;
      while (ancestor) {
        if (ancestor === entity.id) throw new Error('Перемещение создаст циклическую связь');
        ancestor = entities[ancestor]?.parentId ?? null;
      }
      if (command.parentId && !entities[command.parentId]) {
        throw new Error('Целевой родитель не найден');
      }
      if (entity.parentId && entities[entity.parentId]) {
        const oldParent = entities[entity.parentId];
        oldParent.childIds = oldParent.childIds.filter((id) => id !== entity.id);
        markEntityDirty(oldParent);
      }
      const oldRootIdx = roots.indexOf(entity.id);
      if (oldRootIdx >= 0) roots.splice(oldRootIdx, 1);

      entity.parentId = command.parentId;
      markEntityDirty(entity);
      if (command.parentId) {
        const dest = entities[command.parentId];
        const next = [...dest.childIds];
        if (typeof command.index === 'number' && command.index >= 0 && command.index <= next.length) {
          next.splice(command.index, 0, entity.id);
        } else {
          next.push(entity.id);
        }
        dest.childIds = next;
        markEntityDirty(dest);
      } else {
        roots.push(entity.id);
      }
      break;
    }
  }

  return {
    schemaVersion: snapshot.schemaVersion ?? 2,
    entities,
    rootIds: roots,
    revision: snapshot.revision + 1,
    updatedAt: new Date().toISOString(),
  };
}