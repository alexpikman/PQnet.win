import type { CoreSnapshot, Entity } from './model';
import { useExtensionRegistries, type EntityTypeDefinition } from './extensions';

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  entityId?: string;
  code: string;
  message: string;
}

export interface CompatibilityReport {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  checkedAt: string;
}

export function getEntityTypeDef(typeKey: string, list?: EntityTypeDefinition[]): EntityTypeDefinition | undefined {
  const types = list ?? useExtensionRegistries.getState().entityTypes;
  return types.find((item) => item.typeKey === typeKey);
}

export function canAttachChild(
  parentType: string | null,
  childType: string,
): { ok: boolean; reason?: string } {
  const types = useExtensionRegistries.getState().entityTypes;
  const childDef = getEntityTypeDef(childType, types);
  if (!childDef) {
    return { ok: false, reason: `Тип «${childType}» не зарегистрирован в Entity Registry` };
  }
  if (!parentType) {
    if (childDef.canBeRoot) return { ok: true };
    return { ok: false, reason: `Тип «${childDef.title}» не может быть корневым элементом` };
  }
  const parentDef = getEntityTypeDef(parentType, types);
  if (!parentDef) {
    return { ok: false, reason: `Родительский тип «${parentType}» не найден в реестре` };
  }
  if (parentDef.allowedChildren.length > 0 && !parentDef.allowedChildren.includes(childType)) {
    return {
      ok: false,
      reason: `Тип «${childDef.title}» нельзя вложить в «${parentDef.title}»`,
    };
  }
  if (childDef.allowedParents.length > 0 && !childDef.allowedParents.includes(parentType)) {
    return {
      ok: false,
      reason: `«${childDef.title}» допускает только родителей: ${childDef.allowedParents.join(', ')}`,
    };
  }
  return { ok: true };
}

export function canChangeEntityType(
  entity: Entity,
  targetType: string,
  snapshot: CoreSnapshot,
): { ok: boolean; reason?: string } {
  if (entity.type === targetType) return { ok: true };
  const types = useExtensionRegistries.getState().entityTypes;
  const currentDef = getEntityTypeDef(entity.type, types);
  const targetDef = getEntityTypeDef(targetType, types);
  if (!targetDef) return { ok: false, reason: 'Целевой тип не зарегистрирован' };
  if (currentDef && currentDef.convertibleTo.length > 0 && !currentDef.convertibleTo.includes(targetType)) {
    return { ok: false, reason: `Тип «${currentDef.title}» нельзя преобразовать в «${targetDef.title}»` };
  }
  const parent = entity.parentId ? snapshot.entities[entity.parentId] : null;
  const parentCheck = canAttachChild(parent?.type ?? null, targetType);
  if (!parentCheck.ok) return parentCheck;

  for (const childId of entity.childIds) {
    const child = snapshot.entities[childId];
    if (!child) continue;
    if (targetDef.allowedChildren.length > 0 && !targetDef.allowedChildren.includes(child.type)) {
      return {
        ok: false,
        reason: `Дочерний элемент «${child.name}» (${child.type}) несовместим с типом «${targetDef.title}»`,
      };
    }
  }
  return { ok: true };
}

export function validateSnapshot(snapshot: CoreSnapshot): CompatibilityReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const types = useExtensionRegistries.getState().entityTypes;
  const pagePaths = new Map<string, string>();

  for (const entity of Object.values(snapshot.entities)) {
    const typeDef = getEntityTypeDef(entity.type, types);
    if (!typeDef) {
      errors.push({
        id: `missing-type-${entity.id}`,
        severity: 'error',
        entityId: entity.id,
        code: 'UNKNOWN_ENTITY_TYPE',
        message: `Сущность «${entity.name}» использует незарегистрированный тип «${entity.type}»`,
      });
      continue;
    }

    // Check required fields
    for (const field of typeDef.fields) {
      if (field.required) {
        const val = entity.properties[field.key];
        if (val === undefined || val === null || String(val).trim() === '') {
          warnings.push({
            id: `req-${entity.id}-${field.key}`,
            severity: 'warning',
            entityId: entity.id,
            code: 'REQUIRED_FIELD_EMPTY',
            message: `У «${entity.name}» не заполнено обязательное поле «${field.label}»`,
          });
        }
      }
    }

    // Check parent-child compatibility
    if (entity.parentId) {
      const parent = snapshot.entities[entity.parentId];
      if (!parent) {
        errors.push({
          id: `orphan-${entity.id}`,
          severity: 'error',
          entityId: entity.id,
          code: 'ORPHAN_ENTITY',
          message: `Сущность «${entity.name}» ссылается на отсутствующего родителя (${entity.parentId})`,
        });
      } else {
        const check = canAttachChild(parent.type, entity.type);
        if (!check.ok) {
          errors.push({
            id: `hierarchy-${entity.id}`,
            severity: 'error',
            entityId: entity.id,
            code: 'INVALID_HIERARCHY',
            message: check.reason ?? `Недопустимая вложенность для «${entity.name}»`,
          });
        }
      }
    } else if (!snapshot.rootIds.includes(entity.id)) {
      warnings.push({
        id: `unrooted-${entity.id}`,
        severity: 'warning',
        entityId: entity.id,
        code: 'UNROOTED_ENTITY',
        message: `Сущность «${entity.name}» не имеет родителя и не указана в rootIds`,
      });
    }

    // Check cycle
    const visited = new Set<string>([entity.id]);
    let cursor = entity.parentId;
    while (cursor) {
      if (visited.has(cursor)) {
        errors.push({
          id: `cycle-${entity.id}`,
          severity: 'error',
          entityId: entity.id,
          code: 'CYCLE_DETECTED',
          message: `Обнаружена циклическая связь в цепочке «${entity.name}»`,
        });
        break;
      }
      visited.add(cursor);
      cursor = snapshot.entities[cursor]?.parentId ?? null;
    }

    // Check dangling entity references
    const targetRef = entity.properties.targetEntityId;
    if (typeof targetRef === 'string' && targetRef.trim() !== '' && !snapshot.entities[targetRef]) {
      warnings.push({
        id: `dangling-ref-${entity.id}`,
        severity: 'warning',
        entityId: entity.id,
        code: 'BROKEN_TARGET_REF',
        message: `Элемент «${entity.name}» ссылается на удалённую сущность (${targetRef})`,
      });
    }

    // Check duplicate page paths
    if (entity.type === 'page' && typeof entity.properties.path === 'string') {
      const normalized = entity.properties.path.trim();
      if (normalized) {
        if (pagePaths.has(normalized)) {
          warnings.push({
            id: `dup-path-${entity.id}`,
            severity: 'warning',
            entityId: entity.id,
            code: 'DUPLICATE_PATH',
            message: `Маршрут «${normalized}» дублируется у страниц «${pagePaths.get(normalized)}» и «${entity.name}»`,
          });
        } else {
          pagePaths.set(normalized, entity.name);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}
