import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { bindEventActorProvider, emitPlatformEvent } from './events';

export type PlatformRole = 'admin' | 'editor' | 'viewer';

export type PermissionKey =
  | 'entity.create'
  | 'entity.edit'
  | 'entity.delete'
  | 'entity.move'
  | 'entity.archive'
  | 'registry.manage'
  | 'workspace.manage'
  | 'publish.release'
  | 'version.rollback'
  | 'io.import'
  | 'io.export';

export const ROLE_LABELS: Record<PlatformRole, string> = {
  admin: 'Администратор',
  editor: 'Редактор',
  viewer: 'Наблюдатель',
};

const ROLE_PERMISSIONS: Record<PlatformRole, PermissionKey[]> = {
  admin: [
    'entity.create',
    'entity.edit',
    'entity.delete',
    'entity.move',
    'entity.archive',
    'registry.manage',
    'workspace.manage',
    'publish.release',
    'version.rollback',
    'io.import',
    'io.export',
  ],
  editor: [
    'entity.create',
    'entity.edit',
    'entity.move',
    'entity.archive',
    'workspace.manage',
    'io.export',
  ],
  viewer: ['io.export'],
};

const PRIVILEGED_AUDIT_PERMISSIONS = new Set<PermissionKey>([
  'registry.manage',
  'publish.release',
  'version.rollback',
  'io.import',
  'entity.delete',
]);

export interface ActorIdentity {
  actorId: string;
  actorName: string;
}

/**
 * Client-side permission policy contract.
 * NOTE: Until a backend/auth server is connected, these checks act as local Studio UI guards
 * and audit hooks; final enforcement must live on the server.
 */
export interface PermissionVerifier {
  verify: (actor: ActorIdentity, role: PlatformRole, permission: PermissionKey) => boolean;
}

const defaultVerifier: PermissionVerifier = {
  verify: (_actor, role, permission) => ROLE_PERMISSIONS[role].includes(permission),
};

let activeVerifier: PermissionVerifier = defaultVerifier;

export function setPermissionVerifier(verifier: PermissionVerifier): void {
  activeVerifier = verifier;
}

interface PermissionState {
  actor: ActorIdentity;
  role: PlatformRole;
  enforcementMode: 'client-guard';
  setActor: (actor: ActorIdentity) => void;
  setRole: (role: PlatformRole) => void;
  can: (permission: PermissionKey) => boolean;
}

export const usePermissionStore = create<PermissionState>()(
  persist(
    (set, get) => ({
      actor: { actorId: 'usr-local-01', actorName: 'Локальный оператор' },
      role: 'admin',
      enforcementMode: 'client-guard',
      setActor: (actor) => {
        set({
          actor: {
            actorId: actor.actorId.trim() || 'usr-local-01',
            actorName: actor.actorName.trim() || 'Оператор',
          },
        });
        emitPlatformEvent('permission', 'permission.actorChanged', `Смена пользователя: ${actor.actorName}`, 'info');
      },
      setRole: (role) => {
        set({ role });
        emitPlatformEvent('permission', 'permission.roleChanged', `Активная роль изменена на «${ROLE_LABELS[role]}»`, 'info');
      },
      can: (permission) => activeVerifier.verify(get().actor, get().role, permission),
    }),
    {
      name: 'pqnet-permissions-v2',
      storage: createJSONStorage(() => localStorage),
      version: 2,
    },
  ),
);

bindEventActorProvider(() => {
  const state = usePermissionStore.getState();
  return { actorId: state.actor.actorId, actorRole: state.role };
});

export function checkPermission(
  permission: PermissionKey,
  actionLabel?: string,
  options?: { entityId?: string; auditSuccess?: boolean },
): boolean {
  const { can, role, actor } = usePermissionStore.getState();
  const allowed = can(permission);
  if (allowed) {
    if (options?.auditSuccess || PRIVILEGED_AUDIT_PERMISSIONS.has(permission)) {
      emitPlatformEvent(
        'permission',
        'permission.granted',
        `Разрешено (${actor.actorName} · ${ROLE_LABELS[role]}): ${actionLabel ?? permission}`,
        'info',
        { entityId: options?.entityId },
      );
    }
    return true;
  }
  emitPlatformEvent(
    'permission',
    'permission.denied',
    `Отказ доступа (${actor.actorName} · ${ROLE_LABELS[role]}): ${actionLabel ?? permission}`,
    'warning',
    { entityId: options?.entityId },
  );
  return false;
}
