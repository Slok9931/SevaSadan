import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { Brand } from './Brand';
import { LanguageSwitcher } from './LanguageSwitcher';

const NAV_ITEMS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/book', key: 'nav.book', end: false },
  { to: '/donate', key: 'nav.donate', end: false },
] as const;

export function Header() {
  const { t } = useTranslation();

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-container flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
        <Brand />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <nav aria-label="Main" className="flex items-center gap-1">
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
          </nav>
          <LanguageSwitcher />
          <NavLink
            to="/staff"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            {t('nav.staffLogin')}
          </NavLink>
        </div>
      </div>
    </header>
  );
}
