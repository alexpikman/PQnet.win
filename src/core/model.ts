import { z } from 'zod';

export const EntityTypeSchema = z.enum(['site', 'menu', 'section', 'page', 'block', 'button', 'link']);
export type EntityType = z.infer<typeof EntityTypeSchema>;
export const EntitySchema = z.object({
  id: z.string(), type: EntityTypeSchema, name: z.string().min(1), parentId: z.string().nullable(),
  childIds: z.array(z.string()).default([]), properties: z.record(z.unknown()).default({}),
  status: z.enum(['draft', 'published']).default('draft'), version: z.number().int().positive().default(1),
});
export type Entity = z.infer<typeof EntitySchema>;
export interface CoreSnapshot { entities: Record<string, Entity>; rootIds: string[]; revision: number; updatedAt: string; }
export type CoreCommand =
  | { type: 'entity.rename'; entityId: string; name: string }
  | { type: 'entity.move'; entityId: string; parentId: string | null }
  | { type: 'entity.create'; entity: Entity }
  | { type: 'entity.delete'; entityId: string };

export function createInitialSnapshot(): CoreSnapshot {
  const rows: Entity[] = [
    { id: 'site-main', type: 'site', name: 'PQnet', parentId: null, childIds: ['menu-main', 'page-home'], properties: {}, status: 'draft', version: 1 },
    { id: 'menu-main', type: 'menu', name: 'Главное меню', parentId: 'site-main', childIds: ['section-platform', 'section-company'], properties: {}, status: 'draft', version: 1 },
    { id: 'section-platform', type: 'section', name: 'Платформа', parentId: 'menu-main', childIds: ['page-studio'], properties: {}, status: 'draft', version: 1 },
    { id: 'section-company', type: 'section', name: 'Компания', parentId: 'menu-main', childIds: ['page-about'], properties: {}, status: 'draft', version: 1 },
    { id: 'page-home', type: 'page', name: 'Главная', parentId: 'site-main', childIds: ['block-hero', 'block-features'], properties: { path: '/' }, status: 'draft', version: 1 },
    { id: 'page-studio', type: 'page', name: 'PQnet Studio', parentId: 'section-platform', childIds: [], properties: { path: '/studio' }, status: 'draft', version: 1 },
    { id: 'page-about', type: 'page', name: 'О проекте', parentId: 'section-company', childIds: [], properties: { path: '/about' }, status: 'draft', version: 1 },
    { id: 'block-hero', type: 'block', name: 'Первый экран', parentId: 'page-home', childIds: ['button-start'], properties: { variant: 'hero' }, status: 'draft', version: 1 },
    { id: 'block-features', type: 'block', name: 'Возможности', parentId: 'page-home', childIds: [], properties: { variant: 'features' }, status: 'draft', version: 1 },
    { id: 'button-start', type: 'button', name: 'Начать работу', parentId: 'block-hero', childIds: [], properties: { label: 'Начать работу', href: '/studio' }, status: 'draft', version: 1 },
  ];
  return { entities: Object.fromEntries(rows.map((entity) => [entity.id, entity])), rootIds: ['site-main'], revision: 1, updatedAt: new Date().toISOString() };
}

export function applyCommand(snapshot: CoreSnapshot, command: CoreCommand): CoreSnapshot {
  const entities = structuredClone(snapshot.entities);
  const roots = [...snapshot.rootIds];
  if (command.type === 'entity.rename') {
    const entity = entities[command.entityId]; if (!entity) throw new Error('Entity not found');
    entity.name = command.name; entity.version += 1;
  } else if (command.type === 'entity.create') {
    if (entities[command.entity.id]) throw new Error('Entity ID already exists');
    entities[command.entity.id] = command.entity;
    if (command.entity.parentId) {
      const parent = entities[command.entity.parentId]; if (!parent) throw new Error('Parent entity not found');
      parent.childIds = [...parent.childIds, command.entity.id]; parent.version += 1;
    } else roots.push(command.entity.id);
  } else if (command.type === 'entity.delete') {
    const target = entities[command.entityId]; if (!target) throw new Error('Entity not found');
    const remove = (id: string): void => { const item = entities[id]; if (!item) return; item.childIds.forEach(remove); delete entities[id]; };
    remove(command.entityId);
    if (target.parentId && entities[target.parentId]) entities[target.parentId].childIds = entities[target.parentId].childIds.filter((id) => id !== command.entityId);
    const index = roots.indexOf(command.entityId); if (index >= 0) roots.splice(index, 1);
  } else {
    const entity = entities[command.entityId]; if (!entity) throw new Error('Entity not found');
    let ancestor = command.parentId;
    while (ancestor) { if (ancestor === entity.id) throw new Error('Move would create a cycle'); ancestor = entities[ancestor]?.parentId ?? null; }
    if (command.parentId && !entities[command.parentId]) throw new Error('Destination parent not found');
    if (entity.parentId && entities[entity.parentId]) entities[entity.parentId].childIds = entities[entity.parentId].childIds.filter((id) => id !== entity.id);
    const index = roots.indexOf(entity.id); if (index >= 0) roots.splice(index, 1);
    entity.parentId = command.parentId; entity.version += 1;
    if (command.parentId) { entities[command.parentId].childIds.push(entity.id); entities[command.parentId].version += 1; } else roots.push(entity.id);
  }
  return { entities, rootIds: roots, revision: snapshot.revision + 1, updatedAt: new Date().toISOString() };
}