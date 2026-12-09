import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

interface ComingSoonPageProps {
  /** Translation key of the section name, for example "nav.book". */
  titleKey: string;
}

export function ComingSoonPage({ titleKey }: ComingSoonPageProps) {
  const { t } = useTranslation();

  return (
    <section className="mx-auto max-w-container px-4 py-20">
      <p className="font-semibold text-primary">{t(titleKey)}</p>
      <h1 className="mt-2 font-display text-4xl font-bold">{t('comingSoon.title')}</h1>
      <p className="mt-4 max-w-prose text-lg text-muted-foreground">{t('comingSoon.body')}</p>
      <Button asChild className="mt-8" variant="outline">
        <Link to="/">{t('comingSoon.back')}</Link>
      </Button>
    </section>
  );
}
