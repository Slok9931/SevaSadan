import type { TFunction } from 'i18next';
import { ApiError } from './api';

/** Text to show for a failed request. Server messages are used for client mistakes (4xx). */
export function describeError(error: unknown, t: TFunction): string {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return error.message;
  return t('common.tryAgain');
}
