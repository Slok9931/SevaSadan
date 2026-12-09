import { useTranslation } from 'react-i18next';
import { useServerStatus } from '@/lib/queries';
import { cn } from '@/lib/cn';

const STATUS_STYLE = {
  pending: { dot: 'bg-footer-foreground animate-pulse', key: 'status.connecting' },
  success: { dot: 'bg-success', key: 'status.online' },
  error: { dot: 'bg-primary-foreground', key: 'status.offline' },
} as const;

export function ServerStatus() {
  const { t } = useTranslation();
  const { status } = useServerStatus();
  const { dot, key } = STATUS_STYLE[status];

  return (
    <p role="status" className="flex items-center gap-2 text-xs">
      <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', dot)} />
      {t(key)}
    </p>
  );
}
