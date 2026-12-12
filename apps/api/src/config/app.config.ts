// =============================================================================
//  SevaSadan: settings you can edit directly.
//
//  Staff sign in with Google. Anyone whose Google account email is listed here
//  gets the matching role. If an email appears under more than one role, the
//  highest role wins (SUPER_ADMIN, then TRUST_ADMIN, then RECEPTIONIST).
//  Pilgrims do not need to be listed: they sign in with their phone number.
//
//  Secrets (database password, payment keys) never go in this file. They live
//  in environment variables. See apps/api/.env.example.
// =============================================================================
import { appConfigSchema } from './app-config.schema';

const rawConfig = {
  staffEmails: {
    SUPER_ADMIN: [
      'sloktulsyan@gmail.com',
    ],
    TRUST_ADMIN: [
      // 'trustee@example.com',
    ],
    RECEPTIONIST: [
      // 'desk1@example.com',
      // 'desk2@example.com',
    ],
  },
  contact: {
    // Add the business WhatsApp number when you have it, e.g. '+919876543210'.
    whatsappBusinessNumber: '',
    helplineNumber: '',
    supportEmail: '',
  },
  verification: {
    // 'email' is the only option for now. 'sms' and 'whatsapp' come with a provider later.
    phoneCodeDelivery: 'email',
  },
  booking: {
    maxNights: 7,
    maxAdvanceDays: 120,
    maxPeoplePerBooking: 30,
    maxUpcomingBookingsPerPilgrim: 3,
    noShowAfterDays: 1,
  },
  donation: {
    minimumAmountInr: 10,
    suggestedAmountsInr: [101, 501, 1100, 2100],
    // Printed on receipts. Add the trust's registration, PAN and 80G details when you have them.
    organisation: {
      legalName: 'Bihari Ji Mitra Mandal',
      address: '',
      registrationNumber: '',
      pan: '',
      section80G: '',
    },
    receiptPrefix: 'SS',
  },
  retention: {
    dataRetentionYears: 2,
    // Donation records are kept for the trust's accounts unless you turn this on.
    deleteDonationsAfterRetention: false,
  },
};

/** Validated once at startup. A typo in an email address stops the server with a clear message. */
export const appConfig = appConfigSchema.parse(rawConfig);
