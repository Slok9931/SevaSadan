import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { todayInIndia, type Booking } from '@sevasadan/shared';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { DeskSummaryStrip } from '@/components/desk/DeskSummaryStrip';
import { DeskBookingCard } from '@/components/desk/DeskBookingCard';
import { WalkInForm } from '@/components/desk/WalkInForm';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { cn } from '@/lib/cn';
import { useDeskBookings } from '@/lib/desk-api';
import { describeError } from '@/lib/error-message';
import { useAdminPremisesList, useRooms } from '@/lib/premises-api';
import { useCan } from '@/lib/use-can';

interface BookingListProps {
  title: string;
  bookings?: Booking[];
  loading: boolean;
}

function BookingList({ title, bookings, loading }: BookingListProps) {
  const { t } = useTranslation();
  return (
    <section className="space-y-3" aria-label={title}>
      <h2 className="font-display text-2xl font-bold">
        {title}
        {bookings ? (
          <span className="ml-2 text-base font-normal text-muted-foreground">
            ({bookings.length})
          </span>
        ) : null}
      </h2>
      {loading ? <p role="status">{t('common.loading')}</p> : null}
      {bookings?.length === 0 ? <p className="text-muted-foreground">{t('desk.none')}</p> : null}
      <ul className="space-y-4">
        {bookings?.map((booking) => (
          <DeskBookingCard key={booking.id} booking={booking} />
        ))}
      </ul>
    </section>
  );
}

function RoomsBoard({ premisesId }: { premisesId: string }) {
  const { t } = useTranslation();
  const rooms = useRooms(premisesId);

  return (
    <section className="space-y-3" aria-label={t('desk.roomsBoard')}>
      <h2 className="font-display text-2xl font-bold">{t('desk.roomsBoard')}</h2>
      {rooms.data?.length === 0 ? <p>{t('desk.noRooms')}</p> : null}
      <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {rooms.data?.map((room) => {
          const occupied = Boolean(room.occupiedByBookingId);
          const down = room.status !== 'AVAILABLE';
          return (
            <li
              key={room.id}
              className={cn(
                'rounded-md border p-3',
                occupied ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                down && 'opacity-50',
              )}
            >
              <p className="font-display text-xl font-bold">{room.number}</p>
              <p className="text-sm">
                {occupied ? t('desk.inUse') : down ? t('desk.outOfService') : t('desk.free')}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DeskContent() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const premises = useAdminPremisesList();
  const [chosenPremises, setChosenPremises] = useState('');
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState('');
  const canWalkIn = useCan('walkin:create');
  const today = todayInIndia();

  const premisesId = chosenPremises || premises.data?.[0]?.id || '';
  const ready = Boolean(premisesId);
  const arriving = useDeskBookings({ premisesId, status: 'CONFIRMED', arrivalDate: today }, ready);
  const staying = useDeskBookings({ premisesId, status: 'CHECKED_IN' }, ready);
  const results = useDeskBookings({ q: query }, query.length > 0);
  const rooms = useRooms(premisesId);

  return (
    <div className="mx-auto max-w-container space-y-10 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-bold">{t('desk.title')}</h1>
        <Field label={t('desk.premises')} className="w-full sm:w-72">
          {(props) => (
            <Select
              {...props}
              value={premisesId}
              lang={language}
              onChange={(event) => setChosenPremises(event.target.value)}
            >
              {premises.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name[language]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      {ready ? <DeskSummaryStrip premisesId={premisesId} /> : null}

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(typed.trim());
        }}
      >
        <Field label={t('desk.find')} hint={t('desk.findHint')} className="min-w-64 flex-1">
          {(props) => (
            <Input
              {...props}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
        <Button type="submit" size="lg">
          {t('desk.search')}
        </Button>
        {query ? (
          <Button
            type="button"
            size="lg"
            variant="ghost"
            onClick={() => {
              setTyped('');
              setQuery('');
            }}
          >
            {t('rooms.cancel')}
          </Button>
        ) : null}
      </form>

      {query ? (
        <>
          <BookingList
            title={t('desk.results')}
            bookings={results.data}
            loading={results.isPending}
          />
          {results.isError ? (
            <p role="alert" className="text-danger">
              {describeError(results.error, t)}
            </p>
          ) : null}
          {results.data?.length === 0 ? <p>{t('desk.noResults')}</p> : null}
        </>
      ) : null}

      <BookingList
        title={t('desk.arriving')}
        bookings={arriving.data}
        loading={ready && arriving.isPending}
      />
      <BookingList
        title={t('desk.staying')}
        bookings={staying.data}
        loading={ready && staying.isPending}
      />

      {ready ? <RoomsBoard premisesId={premisesId} /> : null}

      {canWalkIn && ready && rooms.data ? (
        <section className="space-y-4" aria-labelledby="walkin-title">
          <h2 id="walkin-title" className="font-display text-2xl font-bold">
            {t('desk.walkIn.title')}
          </h2>
          <WalkInForm key={premisesId} premisesId={premisesId} rooms={rooms.data} />
        </section>
      ) : null}
    </div>
  );
}

export function DeskPage() {
  return (
    <RequirePermission permission="booking:read_all">
      <DeskContent />
    </RequirePermission>
  );
}
