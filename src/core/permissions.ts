import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { emitPlatformEvent } from './events';

export type PlatformRole = 'admin' | 'editor' | 'viewer';

export type PermissionKey =
  | 'entity.create'
  | 'entity.edit'
  | 'entity.delete'
  | 'entity.move'
  | 'registry.manage'
  | 'workspace.manage'
  | 'publish.release'
  | 'version.rollback'
  | 'io.import';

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
    'registry.manage',
    'workspace.manage',
    'publish.release',
    'version.rollback',
    'io.import',
  ],
  editor: [
    'entity.create',
    'entity.edit',
    'entity.move',
    'workspace.manage',
  ],
  viewer: [],
};

interface PermissionState {
  role: PlatformRole;
  setRole: (role: PlatformRole) => void;
  can: (permission: PermissionKey) => boolean;
}

export const usePermissionStore = create<PermissionState>()(
  persist(
    (set, get) => ({
      role: 'admin',
      setRole: (role) => {
        set({ role });
        emitPlatformEvent('permission', 'permission.roleChanged', `Активная роль изменена на «${ROLE_LABELS[role]}»`, 'info');
      },
      can: (permission) => ROLE_PERMISSIONS[get().role].includes(permission),
    }),
    {
      name: 'pqnet-permissions-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

export function checkPermission(permission: PermissionKey, actionLabel?: string): boolean {
  const { can, role } = usePermissionStore.getState();
  if (can(permission)) return true;
  emitPlatformEvent(
    'permission',
    'permission.denied',
    `Недостаточно прав (${ROLE_LABELS[role]}) для операции: ${actionLabel ?? permission}`,
    'warning',
  );
  return false;
}
