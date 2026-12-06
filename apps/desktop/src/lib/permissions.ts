import { roleHasPermission, type AppPermission } from '@varejao-store/contracts/auth';

export function hasPermission(role: string | null | undefined, permission: AppPermission): boolean {
  if (!role) {
    return false;
  }

  return roleHasPermission(role, permission);
}
