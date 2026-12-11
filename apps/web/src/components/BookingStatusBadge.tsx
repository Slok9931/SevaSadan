import { useTranslation } from 'react-i18next';
import type { BookingStatus } from '@sevasadan/shared';
import { cn } from '@/lib/cn';

const ACTIVE: BookingStatus[] = ['CONFIRMED', 'CHECKED_IN'];

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'rounded-full px-3 py-1 text-sm font-semibold',
        ACTIVE.includes(status)
          ? 'bg-primary text-primary-foreground'
          : 'bg-surface text-muted-foreground',
      )}
    >
      {t(`status.${status}`)}
    </span>
  );
}
