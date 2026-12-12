import { useTranslation } from 'react-i18next';
import { useDeskSummary } from '@/lib/desk-api';

function Figure({ label, bookings, people }: { label: string; bookings: number; people: number }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-lg border border-border p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-3xl font-bold text-primary">
        {t('desk.summary.people', { count: people })}
      </p>
      <p className="text-sm text-muted-foreground">
        {t('desk.summary.bookings', { count: bookings })}
      </p>
    </div>
  );
}

/** Arrivals, guests in house, and how full the next week is. */
export function DeskSummaryStrip({ premisesId }: { premisesId: string }) {
  const { t, i18n } = useTranslation();
  const summary = useDeskSummary(premisesId);
  if (!summary.data) return null;

  const { capacity, arrivingToday, inHouse, nights } = summary.data;
  const language = i18n.resolvedLanguage === 'hi' ? 'hi-IN' : 'en-IN';

  return (
    <section aria-label={t('desk.title')} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Figure
          label={t('desk.summary.arriving')}
          bookings={arrivingToday.bookings}
          people={arrivingToday.people}
        />
        <Figure
          label={t('desk.summary.inHouse')}
          bookings={inHouse.bookings}
          people={inHouse.people}
        />
        <div className="rounded-lg border border-border p-4">
          <p className="text-sm text-muted-foreground">{t('desk.roomsBoard')}</p>
          <p className="font-display text-3xl font-bold text-primary">
            {t('desk.summary.capacity', { count: capacity })}
          </p>
        </div>
      </div>

      <div>
        <h2 className="font-display text-xl font-bold">{t('desk.summary.week')}</h2>
        <ul className="mt-3 space-y-2">
          {nights.map((night) => {
            const share =
              capacity > 0 ? Math.min(100, Math.round((night.booked / capacity) * 100)) : 0;
            return (
              <li
                key={night.date}
                className="grid grid-cols-[7rem_1fr_9rem] items-center gap-3 text-sm"
              >
                <span>
                  {new Date(`${night.date}T00:00:00Z`).toLocaleDateString(language, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    timeZone: 'UTC',
                  })}
                </span>
                <span className="h-3 overflow-hidden rounded-full bg-surface" aria-hidden="true">
                  <span className="block h-full bg-primary" style={{ width: `${share}%` }} />
                </span>
                <span className="text-right text-muted-foreground">
                  {t('desk.summary.nightLine', {
                    booked: night.booked,
                    remaining: night.remaining,
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
