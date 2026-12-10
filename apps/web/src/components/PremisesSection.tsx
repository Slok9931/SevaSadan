import { useTranslation } from 'react-i18next';
import { usePublicPremises } from '@/lib/premises-api';

/** Lists the open premises on the home page. Stays hidden until there is something to show. */
export function PremisesSection() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const { data } = usePublicPremises();

  if (!data || data.length === 0) return null;

  return (
    <section className="mx-auto max-w-container px-4 pb-14" aria-labelledby="premises-title">
      <h2 id="premises-title" className="font-display text-3xl font-bold">
        {t('home.premises.title')}
      </h2>
      <ul className="mt-6 grid gap-6 md:grid-cols-2">
        {data.map((premises) => (
          <li key={premises.id} className="rounded-lg border border-border p-6 shadow-soft">
            <h3 lang={language} className="font-display text-xl font-bold text-primary">
              {premises.name[language]}
            </h3>
            <p lang={language} className="mt-2 text-muted-foreground">
              {premises.address[language]}
            </p>
            {premises.contactPhone ? (
              <a
                href={`tel:${premises.contactPhone}`}
                className="mt-3 inline-block underline underline-offset-4"
              >
                {premises.contactPhone}
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
