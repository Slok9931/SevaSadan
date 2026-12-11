import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MyDonations } from '@/components/MyDonations';
import { BookingStatusBadge } from '@/components/BookingStatusBadge';
import { Button } from '@/components/ui/button';
import { useCancelBooking, useMyBookings } from '@/lib/booking-api';
import { describeError } from '@/lib/error-message';
import { usePublicPremises } from '@/lib/premises-api';

export function MyBookingsPage() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const bookings = useMyBookings();
  const premises = usePublicPremises();
  const cancel = useCancelBooking();

  const placeName = (id: string) =>
    premises.data?.find((item) => item.id === id)?.name[language] ?? '';

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl font-bold">{t('myBookings.title')}</h1>
        <Button asChild>
          <Link to="/book">{t('nav.book')}</Link>
        </Button>
      </div>

      {bookings.isPending ? (
        <p role="status" className="mt-6">
          {t('common.loading')}
        </p>
      ) : null}
      {bookings.isError ? (
        <p role="alert" className="mt-6 text-danger">
          {describeError(bookings.error, t)}
        </p>
      ) : null}
      {bookings.data?.length === 0 ? (
        <p className="mt-6 text-muted-foreground">{t('myBookings.empty')}</p>
      ) : null}
      {cancel.isError ? (
        <p role="alert" className="mt-6 text-danger">
          {describeError(cancel.error, t)}
        </p>
      ) : null}

      <ul className="mt-6 space-y-4">
        {bookings.data?.map((booking) => (
          <li key={booking.id} className="rounded-lg border border-border p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-display text-xl font-bold tracking-wider text-primary">
                {booking.reference}
              </p>
              <BookingStatusBadge status={booking.status} />
            </div>
            <p lang={language} className="mt-2 font-semibold">
              {placeName(booking.premisesId)}
            </p>
            <p className="text-muted-foreground">
              {booking.arrivalDate} → {booking.departureDate} ·{' '}
              {t('people', { count: booking.people })}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {booking.passCode ? (
                <Button asChild variant="outline">
                  <Link to={`/pass/${booking.reference}?code=${booking.passCode}`}>
                    {t('myBookings.viewPass')}
                  </Link>
                </Button>
              ) : null}
              {booking.status === 'CONFIRMED' ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={cancel.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        t('myBookings.confirmCancel', { reference: booking.reference }),
                      )
                    ) {
                      cancel.mutate(booking.id);
                    }
                  }}
                >
                  {t('myBookings.cancel')}
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <MyDonations />
    </section>
  );
}
