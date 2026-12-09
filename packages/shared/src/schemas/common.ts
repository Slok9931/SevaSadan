import { z } from 'zod';
import { LANGUAGES } from '../languages';
import { isValidVerhoeff } from '../utils/verhoeff';

export const languageSchema = z.enum(LANGUAGES);

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

/**
 * Indian mobile number. Accepts "9876543210", "+91 98765 43210", "09876543210"
 * and normalises to E.164 ("+919876543210").
 */
export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .transform((value) => value.replace(/^(\+91|91|0)(?=\d{10}$)/, ''))
  .refine((value) => /^[6-9]\d{9}$/.test(value), {
    message: 'Enter a valid 10-digit Indian mobile number',
  })
  .transform((value) => `+91${value}`);

/** Aadhaar number format check (12 digits, not starting with 0 or 1, valid checksum). */
export const aadhaarNumberSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .refine((value) => /^[2-9]\d{11}$/.test(value) && isValidVerhoeff(value), {
    message: 'Enter a valid 12-digit Aadhaar number',
  });

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
