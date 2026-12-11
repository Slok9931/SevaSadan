import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookingStatusBadge } from '@/components/BookingStatusBadge';
import { QrCode } from '@/components/QrCode';
import { Button } from '@/components/ui/button';
import { usePass } from '@/lib/booking-api';

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold">{children}</dd>
    </div>
  );
}

/** The pass opened from the email link. The secret code in the link is what unlocks it. */
export function PassPage() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const { reference } = useParams<{ reference: string }>();
  const [params] = useSearchParams();
  const code = params.get('code');
  const pass = usePass(reference, code);

  if (!code || pass.isError) {
    return (
      <section className="mx-auto max-w-lg px-4 py-20">
        <p role="alert" className="text-lg">
          {t('pass.notFound')}
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/">{t('common.backHome')}</Link>
        </Button>
      </section>
    );
  }
  if (!pass.data) {
    return (
      <p role="status" className="px-4 py-20 text-center text-muted-foreground">
        {t('common.loading')}
      </p>
    );
  }

  const { booking, premises } = pass.data;

  return (
    <section className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-lg border-2 border-primary p-6 text-center shadow-soft">
        <p className="font-display text-sm font-semibold text-primary">{t('pass.title')}</p>
        <h1 lang={language} className="mt-1 font-display text-2xl font-bold">
          {premises.name[language]}
        </h1>
        <div className="mt-5 flex justify-center">
          <QrCode value={`${booking.reference}.${code}`} label={t('pass.show')} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{t('pass.show')}</p>
        <p className="mt-2 font-display text-3xl font-bold tracking-widest text-primary">
          {booking.reference}
        </p>
        <div className="mt-3 flex justify-center">
          <BookingStatusBadge status={booking.status} />
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 text-left">
          <Detail label={t('pass.arrival')}>{booking.arrivalDate}</Detail>
          <Detail label={t('pass.departure')}>{booking.departureDate}</Detail>
          <Detail label={t('pass.guests')}>{t('people', { count: booking.people })}</Detail>
          {booking.roomNumbers.length > 0 ? (
            <Detail label={t('pass.rooms')}>{booking.roomNumbers.join(', ')}</Detail>
          ) : null}
        </dl>
        <p lang={language} className="mt-6 text-sm text-muted-foreground">
          {premises.address[language]}
        </p>
        {premises.contactPhone ? (
          <a href={`tel:${premises.contactPhone}`} className="text-sm underline underline-offset-4">
            {premises.contactPhone}
          </a>
        ) : null}
      </div>
      <div className="mt-6 text-center print:hidden">
        <Button type="button" variant="outline" onClick={() => window.print()}>
          {t('pass.print')}
        </Button>
      </div>
    </section>
  );
}
