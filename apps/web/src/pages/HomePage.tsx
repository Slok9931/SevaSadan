import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@sevasadan/shared';
import logoUrl from '@/assets/logo.png';
import { PremisesSection } from '@/components/PremisesSection';
import { Button } from '@/components/ui/button';

const STEPS = ['step1', 'step2', 'step3'] as const;

export function HomePage() {
  const { t } = useTranslation();

  return (
    <>
      <section className="mx-auto grid max-w-container items-center gap-10 px-4 py-12 md:grid-cols-[1.15fr_0.85fr] md:py-20">
        <div>
          <h1
            lang="hi"
            className="font-display text-6xl font-bold leading-tight text-primary md:text-8xl"
          >
            {BRAND.name.hi}
          </h1>
          <p lang="hi" className="mt-2 font-display text-2xl text-foreground md:text-3xl">
            {BRAND.subtitle.hi}
          </p>
          <p className="mt-6 max-w-prose text-lg text-muted-foreground">{t('home.lead')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/book">{t('cta.book')}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/donate">{t('cta.donate')}</Link>
            </Button>
          </div>
        </div>
        <img
          src={logoUrl}
          alt=""
          width={512}
          height={512}
          className="mx-auto w-full max-w-sm object-contain md:max-w-none"
        />
      </section>

      <section className="bg-band text-band-foreground" aria-labelledby="how-title">
        <div className="mx-auto max-w-container px-4 py-14">
          <h2 id="how-title" className="font-display text-3xl font-bold">
            {t('home.how.title')}
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-band-foreground font-display text-lg font-bold"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{t(`home.how.${step}.title`)}</h3>
                  <p className="mt-1 opacity-90">{t(`home.how.${step}.body`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-container px-4 py-14">
        <div className="max-w-2xl border-l-4 border-primary bg-surface p-6">
          <h2 className="font-display text-2xl font-bold text-primary">{t('home.free.title')}</h2>
          <p className="mt-2 text-lg">{t('home.free.body')}</p>
        </div>
      </section>
      <PremisesSection />
    </>
  );
}
