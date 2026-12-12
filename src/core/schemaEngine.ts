import type { CoreSnapshot, Entity } from './model';
import { useExtensionRegistries, type EntityTypeDefinition } from './extensions';

export type PublishPolicy = 'strict' | 'allow-warnings';

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  entityId?: string;
  code: string;
  message: string;
}

export interface CompatibilityReport {
  valid: boolean;
  canPublishStrict: boolean;
  canPublishWithWarnings: boolean;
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
  list?: EntityTypeDefinition[],
): { ok: boolean; reason?: string } {
  const types = list ?? useExtensionRegistries.getState().entityTypes;
  const childDef = getEntityTypeDef(childType, types);
  if (!childDef) {
    return { ok: false, reason: `Тип «${childType}» не зарегистрирован в Entity Registry` };
  }
  if (childDef.enabled === false) {
    return { ok: false, reason: `Тип «${childDef.title}» отключён в реестре расширений` };
  }
  if (!parentType) {
    if (childDef.canBeRoot) return { ok: true };
    return { ok: false, reason: `Тип «${childDef.title}» не может быть корневым элементом` };
  }
  if (childDef.canBeRoot && childDef.allowedParents.length === 0) {
    return { ok: false, reason: `Корневой тип «${childDef.title}» нельзя вложить внутрь другого элемента` };
  }
  const parentDef = getEntityTypeDef(parentType, types);
  if (!parentDef) {
    return { ok: false, reason: `Родительский тип «${parentType}» не найден в реестре` };
  }
  if (parentDef.childrenPolicy !== 'any') {
    if (parentDef.allowedChildren.length === 0) {
      return {
        ok: false,
        reason: `Тип «${parentDef.title}» не допускает вложение дочерних элементов`,
      };
    }
    const explicitlyAllowedByParent = parentDef.allowedChildren.includes(childType);
    const customChildTargetsContainer = !childDef.builtIn && childDef.allowedParents.includes(parentType);
    if (!explicitlyAllowedByParent && !customChildTargetsContainer) {
      return {
        ok: false,
        reason: `Тип «${parentDef.title}» не допускает вложение «${childDef.title}»`,
      };
    }
  }
  if (
    parentDef.childrenPolicy !== 'any' &&
    childDef.allowedParents.length > 0 &&
    !childDef.allowedParents.includes(parentType)
  ) {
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
  list?: EntityTypeDefinition[],
): { ok: boolean; reason?: string } {
  if (entity.type === targetType) return { ok: true };
  const types = list ?? useExtensionRegistries.getState().entityTypes;
  const currentDef = getEntityTypeDef(entity.type, types);
  const targetDef = getEntityTypeDef(targetType, types);
  if (!targetDef) return { ok: false, reason: 'Целевой тип не зарегистрирован' };
  if (targetDef.enabled === false) return { ok: false, reason: `Тип «${targetDef.title}» отключён` };
  if (currentDef && currentDef.convertibleTo.length > 0 && !currentDef.convertibleTo.includes(targetType)) {
    return { ok: false, reason: `Тип «${currentDef.title}» нельзя преобразовать в «${targetDef.title}»` };
  }
  const parent = entity.parentId ? snapshot.entities[entity.parentId] : null;
  const parentCheck = canAttachChild(parent?.type ?? null, targetType, types);
  if (!parentCheck.ok) return parentCheck;

  for (const childId of entity.childIds) {
    const child = snapshot.entities[childId];
    if (!child) continue;
    if (targetDef.childrenPolicy !== 'any' && !targetDef.allowedChildren.includes(child.type)) {
      return {
        ok: false,
        reason: `Дочерний элемент «${child.name}» (${child.type}) несовместим с типом «${targetDef.title}»`,
      };
    }
  }
  return { ok: true };
}

export function validateSnapshot(
  snapshot: CoreSnapshot,
  options?: { entityTypes?: EntityTypeDefinition[] },
): CompatibilityReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const types = options?.entityTypes ?? useExtensionRegistries.getState().entityTypes;
  const pagePaths = new Map<string, string>();

  for (const entity of Object.values(snapshot.entities)) {
    const isArchived = entity.status === 'archived';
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

    if (typeDef.enabled === false && !isArchived) {
      errors.push({
        id: `disabled-type-${entity.id}`,
        severity: 'error',
        entityId: entity.id,
        code: 'DISABLED_ENTITY_TYPE',
        message: `Тип «${typeDef.title}», используемый в «${entity.name}», отключён`,
      });
    }

    // Check required fields according to schema severity (default: error)
    if (!isArchived) {
      for (const field of typeDef.fields) {
        if (field.required) {
          const val = entity.properties[field.key];
          if (val === undefined || val === null || String(val).trim() === '') {
            const sev = field.requiredSeverity ?? 'error';
            const issue: ValidationIssue = {
              id: `req-${entity.id}-${field.key}`,
              severity: sev,
              entityId: entity.id,
              code: 'REQUIRED_FIELD_EMPTY',
              message: `У «${entity.name}» не заполнено обязательное поле «${field.label}»`,
            };
            if (sev === 'error') errors.push(issue);
            else warnings.push(issue);
          }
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
        const check = canAttachChild(parent.type, entity.type, types);
        if (!check.ok && !isArchived) {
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
      errors.push({
        id: `unrooted-${entity.id}`,
        severity: 'error',
        entityId: entity.id,
        code: 'UNROOTED_ENTITY',
        message: `Сущность «${entity.name}» не имеет родителя и не входит в rootIds`,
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
    if (!isArchived && typeof targetRef === 'string' && targetRef.trim() !== '') {
      const targetEntity = snapshot.entities[targetRef];
      if (!targetEntity) {
        warnings.push({
          id: `dangling-ref-${entity.id}`,
          severity: 'warning',
          entityId: entity.id,
          code: 'BROKEN_TARGET_REF',
          message: `Элемент «${entity.name}» ссылается на удалённую сущность (${targetRef})`,
        });
      } else if (targetEntity.status === 'archived') {
        warnings.push({
          id: `archived-ref-${entity.id}`,
          severity: 'warning',
          entityId: entity.id,
          code: 'ARCHIVED_TARGET_REF',
          message: `Элемент «${entity.name}» ссылается на архивную сущность «${targetEntity.name}»`,
        });
      }
    }

    // Check duplicate page paths (blocking error!)
    if (!isArchived && entity.type === 'page' && typeof entity.properties.path === 'string') {
      const normalized = entity.properties.path.trim();
      if (normalized) {
        if (pagePaths.has(normalized)) {
          errors.push({
            id: `dup-path-${entity.id}`,
            severity: 'error',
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
    canPublishStrict: errors.length === 0 && warnings.length === 0,
    canPublishWithWarnings: errors.length === 0,
    errors,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}
