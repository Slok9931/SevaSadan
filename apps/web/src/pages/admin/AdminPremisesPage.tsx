import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/error-message';
import { useAdminPremisesList } from '@/lib/premises-api';
import { useCan } from '@/lib/use-can';

export function AdminPremisesPage() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const premises = useAdminPremisesList();
  const canManage = useCan('premises:manage');

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">{t('premises.title')}</h1>
        {canManage ? (
          <Button asChild>
            <Link to="/admin/premises/new">{t('premises.add')}</Link>
          </Button>
        ) : null}
      </div>

      {premises.isPending ? <p role="status">{t('common.loading')}</p> : null}
      {premises.isError ? (
        <p role="alert" className="text-danger">
          {describeError(premises.error, t)}
        </p>
      ) : null}
      {premises.data && premises.data.length === 0 ? (
        <p className="text-muted-foreground">{t('premises.empty')}</p>
      ) : null}

      <ul className="divide-y divide-border rounded-md border border-border">
        {premises.data?.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p lang={language} className="text-lg font-semibold">
                {item.name[language]}
              </p>
              <p lang={language} className="text-muted-foreground">
                {item.address[language]}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-surface px-3 py-1 text-sm font-semibold text-primary">
                {item.isActive ? t('premises.open') : t('premises.hidden')}
              </span>
              <Button asChild variant="outline">
                <Link to={`/admin/premises/${item.id}`}>{t('premises.edit')}</Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
