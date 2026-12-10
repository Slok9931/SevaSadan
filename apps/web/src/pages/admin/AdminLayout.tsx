import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { useAuthStore } from '@/lib/auth-store';

export function AdminLayout() {
  const { t } = useTranslation();
  const name = useAuthStore((state) => state.user?.name);

  return (
    <RequirePermission permission="room:read">
      <div className="mx-auto max-w-container px-4 py-10">
        <header className="mb-8 border-b border-border pb-4">
          <p className="font-semibold text-primary">{t('admin.title')}</p>
          {name ? (
            <p className="text-sm text-muted-foreground">{t('admin.signedInAs', { name })}</p>
          ) : null}
        </header>
        <Outlet />
      </div>
    </RequirePermission>
  );
}
