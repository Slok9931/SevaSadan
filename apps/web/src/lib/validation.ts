import type { TFunction } from 'i18next';
import { z } from 'zod';

/** Messages written in the shared schemas (in English), and the translation key for each. */
const KNOWN_MESSAGES: Record<string, string> = {
  Required: 'validation.required',
  'Invalid identifier': 'validation.invalid',
  'Enter the name': 'validation.messages.name',
  'Enter your name': 'validation.messages.name',
  'Enter a valid 10-digit Indian mobile number': 'validation.messages.phone',
  'Enter a valid 12-digit Aadhaar number': 'validation.messages.aadhaar',
  'Enter a valid date': 'validation.messages.date',
  'Departure must be after arrival': 'validation.messages.departureAfterArrival',
  'At least one adult is needed': 'validation.messages.adultNeeded',
  'Choose at least one room': 'validation.messages.roomNeeded',
  'Enter a whole number of rupees': 'validation.messages.wholeRupees',
  'Enter the 6-digit code': 'validation.messages.sixDigitCode',
};

export const KNOWN_VALIDATION_KEYS = Object.values(KNOWN_MESSAGES);
export const KNOWN_VALIDATION_MESSAGES = Object.keys(KNOWN_MESSAGES);

/** Shows a form error in the page language. Unknown messages are shown as they are. */
export function localizeValidation(message: string | undefined, t: TFunction): string | undefined {
  if (!message) return message;
  const key = KNOWN_MESSAGES[message];
  return key ? t(key) : message;
}

interface IssueDetail {
  code: string;
  origin?: string;
  minimum?: unknown;
  maximum?: unknown;
  format?: string;
}

/**
 * Makes the built-in Zod messages (empty field, too short, bad email) follow the page language.
 * Called with a translate function that reads the current language each time.
 */
export function installValidationMessages(t: TFunction): void {
  z.config({
    customError: (issue) => {
      const detail = issue as IssueDetail;
      switch (detail.code) {
        case 'invalid_type':
          return t('validation.required');
        case 'too_small': {
          const count = Number(detail.minimum);
          if (detail.origin === 'string') {
            return count <= 1 ? t('validation.required') : t('validation.tooShort', { count });
          }
          return t('validation.tooSmall', { count });
        }
        case 'too_big': {
          const count = Number(detail.maximum);
          return detail.origin === 'string'
            ? t('validation.tooLong', { count })
            : t('validation.tooBig', { count });
        }
        case 'invalid_format':
          return detail.format === 'email' ? t('validation.email') : t('validation.invalid');
        case 'invalid_value':
          return t('validation.invalid');
        default:
          return undefined;
      }
    },
  });
}
