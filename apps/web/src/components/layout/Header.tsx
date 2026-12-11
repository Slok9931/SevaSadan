import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isStaffRole } from '@sevasadan/shared';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { signOut } from '@/lib/session';
import { Brand } from './Brand';
import { LanguageSwitcher } from './LanguageSwitcher';

const NAV_ITEMS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/book', key: 'nav.book', end: false },
  { to: '/donate', key: 'nav.donate', end: false },
] as const;

export function Header() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);

  return (
    <header className="border-b border-border bg-background print:hidden">
      <div className="mx-auto flex max-w-container flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
        <Brand />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
            {NAV_ITEMS.map(({ to, key, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-2 text-sm font-semibold transition-colors hover:bg-surface',
                    isActive
                      ? 'text-primary underline decoration-2 underline-offset-8'
                      : 'text-foreground',
                  )
                }
              >
                {t(key)}
              </NavLink>
            ))}
            {user ? (
              <NavLink
                to="/my-bookings"
                className="rounded-md px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-surface"
              >
                {t('nav.myBookings')}
              </NavLink>
            ) : null}
            {user && isStaffRole(user.role) ? (
              <NavLink
                to="/desk"
                className="rounded-md px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-surface"
              >
                {t('nav.desk')}
              </NavLink>
            ) : null}
            {user && isStaffRole(user.role) ? (
              <NavLink
                to="/admin"
                className="rounded-md px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-surface"
              >
                {t('nav.admin')}
              </NavLink>
            ) : null}
          </nav>
          <LanguageSwitcher />
          {user ? (
            <Button type="button" variant="outline" onClick={() => void signOut()}>
              {t('nav.signOut')}
            </Button>
          ) : status === 'anonymous' ? (
            <>
              <Button asChild variant="outline">
                <Link to="/login">{t('nav.signIn')}</Link>
              </Button>
              <Link
                to="/staff"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                {t('nav.staffLogin')}
              </Link>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
