import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { todayInIndia, type Booking } from '@sevasadan/shared';
import { BookingStatusBadge } from '@/components/BookingStatusBadge';
import { Button } from '@/components/ui/button';
import { useCheckIn, useCheckOut, useDeskCancel, useNoShow } from '@/lib/desk-api';
import { describeError } from '@/lib/error-message';
import { useRooms } from '@/lib/premises-api';
import { useCan } from '@/lib/use-can';
import { RoomChooser } from './RoomChooser';

function CheckInPanel({ booking, onDone }: { booking: Booking; onDone: () => void }) {
  const { t } = useTranslation();
  const rooms = useRooms(booking.premisesId);
  const checkIn = useCheckIn();
  const [selected, setSelected] = useState<string[]>([]);

  return (
    <div className="mt-4 space-y-3 rounded-md bg-surface p-4">
      <p className="font-semibold">{t('desk.chooseRooms')}</p>
      {rooms.data?.length === 0 ? <p>{t('desk.noRooms')}</p> : null}
      {rooms.data ? (
        <RoomChooser rooms={rooms.data} selected={selected} onChange={setSelected} />
      ) : null}
      {checkIn.isError ? (
        <p role="alert" className="text-danger">
          {describeError(checkIn.error, t)}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          disabled={selected.length === 0 || checkIn.isPending}
          onClick={() =>
            checkIn.mutate({ id: booking.id, roomIds: selected }, { onSuccess: onDone })
          }
        >
          {t('desk.confirmCheckIn')}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t('rooms.cancel')}
        </Button>
      </div>
      {selected.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('desk.needRooms')}</p>
      ) : null}
    </div>
  );
}

/** One booking at the desk, with the actions that make sense for its state. */
export function DeskBookingCard({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const [choosingRooms, setChoosingRooms] = useState(false);
  const canCheckIn = useCan('stay:check_in');
  const canCheckOut = useCan('stay:check_out');
  const canManage = useCan('booking:manage');
  const checkOut = useCheckOut();
  const cancel = useDeskCancel();
  const noShow = useNoShow();
  const failure = checkOut.error ?? cancel.error ?? noShow.error;
  const arrived = booking.arrivalDate <= todayInIndia();

  const confirmThen = (message: string, action: () => void) => {
    if (window.confirm(message)) action();
  };

  return (
    <li className="rounded-lg border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">{booking.leadName}</p>
          <p className="text-muted-foreground">
            <a href={`tel:${booking.phone}`} className="underline underline-offset-4">
              {booking.phone}
            </a>{' '}
            · {t('people', { count: booking.people })}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-lg font-bold tracking-wider text-primary">
            {booking.reference}
          </p>
          <BookingStatusBadge status={booking.status} />
        </div>
      </div>
      <p className="mt-2 text-muted-foreground">
        {booking.arrivalDate} → {booking.departureDate}
        {booking.roomNumbers.length > 0
          ? ` · ${t('pass.rooms')} ${booking.roomNumbers.join(', ')}`
          : ''}
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        {booking.status === 'CONFIRMED' && canCheckIn ? (
          arrived ? (
            <Button type="button" onClick={() => setChoosingRooms(true)} disabled={choosingRooms}>
              {t('desk.checkIn')}
            </Button>
          ) : (
            <span className="self-center text-sm text-muted-foreground">
              {t('desk.from', { date: booking.arrivalDate })}
            </span>
          )
        ) : null}
        {booking.status === 'CHECKED_IN' && canCheckOut ? (
          <Button
            type="button"
            disabled={checkOut.isPending}
            onClick={() =>
              confirmThen(t('desk.confirmCheckOut', { reference: booking.reference }), () =>
                checkOut.mutate(booking.id),
              )
            }
          >
            {t('desk.checkOut')}
          </Button>
        ) : null}
        {booking.status === 'CONFIRMED' && canManage ? (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={cancel.isPending}
              onClick={() =>
                confirmThen(t('desk.confirmCancel', { reference: booking.reference }), () =>
                  cancel.mutate(booking.id),
                )
              }
            >
              {t('desk.cancel')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={noShow.isPending}
              onClick={() =>
                confirmThen(t('desk.confirmNoShow', { reference: booking.reference }), () =>
                  noShow.mutate(booking.id),
                )
              }
            >
              {t('desk.noShow')}
            </Button>
          </>
        ) : null}
      </div>

      {failure ? (
        <p role="alert" className="mt-3 text-danger">
          {describeError(failure, t)}
        </p>
      ) : null}
      {choosingRooms ? (
        <CheckInPanel booking={booking} onDone={() => setChoosingRooms(false)} />
      ) : null}
    </li>
  );
}
