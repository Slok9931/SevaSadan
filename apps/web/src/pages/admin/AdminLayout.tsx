import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { useCan } from '@/lib/use-can';

export function AdminLayout() {
  const { t } = useTranslation();
  const name = useAuthStore((state) => state.user?.name);
  const canSeeDonations = useCan('donation:read_all');
  const canSeeAudit = useCan('audit:view');
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'rounded-md px-3 py-2 font-semibold hover:bg-surface',
      isActive ? 'text-primary underline decoration-2 underline-offset-8' : 'text-foreground',
    );

  return (
    <RequirePermission permission="room:read">
      <div className="mx-auto max-w-container px-4 py-10">
        <header className="mb-8 border-b border-border pb-4">
          <p className="font-semibold text-primary">{t('admin.title')}</p>
          {name ? (
            <p className="text-sm text-muted-foreground">{t('admin.signedInAs', { name })}</p>
          ) : null}
          <nav aria-label={t('admin.title')} className="mt-3 flex flex-wrap gap-2">
            <NavLink to="/admin/premises" className={linkClass}>
              {t('premises.title')}
            </NavLink>
            {canSeeDonations ? (
              <NavLink to="/admin/donations" className={linkClass}>
                {t('adminDonations.title')}
              </NavLink>
            ) : null}
            {canSeeAudit ? (
              <NavLink to="/admin/audit" className={linkClass}>
                {t('audit.title')}
              </NavLink>
            ) : null}
          </nav>
        </header>
        <Outlet />
      </div>
    </RequirePermission>
  );
}
