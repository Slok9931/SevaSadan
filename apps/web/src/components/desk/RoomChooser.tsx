import { useTranslation } from 'react-i18next';
import type { Room } from '@sevasadan/shared';
import { cn } from '@/lib/cn';

interface RoomChooserProps {
  rooms: Room[];
  selected: string[];
  onChange: (roomIds: string[]) => void;
}

/** A tick list of rooms. Rooms that are in use or out of service cannot be chosen. */
export function RoomChooser({ rooms, selected, onChange }: RoomChooserProps) {
  const { t } = useTranslation();

  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);

  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {rooms.map((room) => {
        const occupied = Boolean(room.occupiedByBookingId);
        const unavailable = occupied || room.status !== 'AVAILABLE';
        return (
          <li key={room.id}>
            <label
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-md border border-border p-3',
                unavailable && 'cursor-not-allowed opacity-50',
                selected.includes(room.id) && 'border-primary bg-surface',
              )}
            >
              <input
                type="checkbox"
                className="h-5 w-5 accent-primary"
                checked={selected.includes(room.id)}
                disabled={unavailable}
                onChange={() => toggle(room.id)}
              />
              <span>
                <span className="block font-semibold">
                  {room.number} · {t(`rooms.types.${room.type}`)}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {occupied
                    ? t('desk.inUse')
                    : room.status !== 'AVAILABLE'
                      ? t('desk.outOfService')
                      : t('desk.sleeps', { count: room.capacity })}
                </span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
