import { describe, expect, it } from 'vitest';
import { appConfig } from './app.config';
import { appConfigSchema } from './app-config.schema';

describe('app config', () => {
  it('ships with a valid default configuration', () => {
    expect(appConfig.retention.dataRetentionYears).toBe(2);
  });

  it('normalises staff emails and rejects typos', () => {
    const valid = appConfigSchema.parse({
      staffEmails: { SUPER_ADMIN: [' Owner@Example.com '], TRUST_ADMIN: [], RECEPTIONIST: [] },
      contact: { whatsappBusinessNumber: '+919876543210', helplineNumber: '', supportEmail: '' },
      verification: { phoneCodeDelivery: 'email' },
      booking: {
        maxNights: 7,
        maxAdvanceDays: 120,
        maxPeoplePerBooking: 30,
        maxUpcomingBookingsPerPilgrim: 3,
        noShowAfterDays: 1,
      },
      donation: {
        minimumAmountInr: 10,
        suggestedAmountsInr: [101],
        organisation: {
          legalName: 'Trust',
          address: '',
          registrationNumber: '',
          pan: '',
          section80G: '',
        },
        receiptPrefix: 'SS',
      },
      retention: { dataRetentionYears: 2, deleteDonationsAfterRetention: false },
    });
    expect(valid.staffEmails.SUPER_ADMIN).toEqual(['owner@example.com']);

    const typo = appConfigSchema.safeParse({
      staffEmails: { SUPER_ADMIN: ['not-an-email'], TRUST_ADMIN: [], RECEPTIONIST: [] },
      contact: { whatsappBusinessNumber: '98765', helplineNumber: '', supportEmail: '' },
      verification: { phoneCodeDelivery: 'email' },
      booking: {
        maxNights: 7,
        maxAdvanceDays: 120,
        maxPeoplePerBooking: 30,
        maxUpcomingBookingsPerPilgrim: 3,
        noShowAfterDays: 1,
      },
      donation: {
        minimumAmountInr: 10,
        suggestedAmountsInr: [101],
        organisation: {
          legalName: 'Trust',
          address: '',
          registrationNumber: '',
          pan: '',
          section80G: '',
        },
        receiptPrefix: 'SS',
      },
      retention: { dataRetentionYears: 2, deleteDonationsAfterRetention: false },
    });
    expect(typo.success).toBe(false);
  });
});
