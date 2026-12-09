import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto max-w-container px-4 py-20">
      <h1 className="font-display text-4xl font-bold">{t('notFound.title')}</h1>
      <p className="mt-4 max-w-prose text-lg text-muted-foreground">{t('notFound.body')}</p>
      <Button asChild className="mt-8" variant="outline">
        <Link to="/">{t('notFound.back')}</Link>
      </Button>
    </section>
  );
}
