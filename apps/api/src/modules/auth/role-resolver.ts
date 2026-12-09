import { STAFF_ROLES, type StaffRole } from '@sevasadan/shared';
import { appConfig } from '../../config/app.config';
import type { AppConfig } from '../../config/app-config.schema';

/**
 * Finds the staff role for a Google account email, or null if the email is not listed.
 * When an email is listed under several roles, the first match in STAFF_ROLES wins
 * (SUPER_ADMIN, then TRUST_ADMIN, then RECEPTIONIST).
 */
export function resolveStaffRole(
  email: string,
  staffEmails: AppConfig['staffEmails'] = appConfig.staffEmails,
): StaffRole | null {
  const normalised = email.trim().toLowerCase();
  return STAFF_ROLES.find((role) => staffEmails[role].includes(normalised)) ?? null;
}
