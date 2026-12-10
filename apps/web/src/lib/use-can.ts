import { hasPermission, type Permission } from '@sevasadan/shared';
import { useAuthStore } from './auth-store';

/** Whether the signed-in user's role includes the permission. The server still enforces it. */
export function useCan(permission: Permission): boolean {
  const role = useAuthStore((state) => state.user?.role);
  return role ? hasPermission(role, permission) : false;
}
