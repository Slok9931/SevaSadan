import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Permission } from '@sevasadan/shared';
import { useAuthStore } from '@/lib/auth-store';
import { useCan } from '@/lib/use-can';

interface RequirePermissionProps {
  permission: Permission;
  children: ReactNode;
}

/** Shows the page only to signed-in users whose role has the permission. */
export function RequirePermission({ permission, children }: RequirePermissionProps) {
  const { t } = useTranslation();
  const status = useAuthStore((state) => state.status);
  const allowed = useCan(permission);

  if (status === 'unknown') {
    return (
      <p role="status" className="px-4 py-20 text-center text-muted-foreground">
        {t('common.loading')}
      </p>
    );
  }
  if (status === 'anonymous') return <Navigate to="/staff" replace />;
  if (!allowed) {
    return (
      <p role="alert" className="mx-auto max-w-container px-4 py-20 text-lg">
        {t('admin.forbidden')}
      </p>
    );
  }
  return <>{children}</>;
}
