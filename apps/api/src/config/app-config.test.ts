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
      retention: { dataRetentionYears: 2 },
    });
    expect(valid.staffEmails.SUPER_ADMIN).toEqual(['owner@example.com']);

    const typo = appConfigSchema.safeParse({
      staffEmails: { SUPER_ADMIN: ['not-an-email'], TRUST_ADMIN: [], RECEPTIONIST: [] },
      contact: { whatsappBusinessNumber: '98765', helplineNumber: '', supportEmail: '' },
      verification: { phoneCodeDelivery: 'email' },
      retention: { dataRetentionYears: 2 },
    });
    expect(typo.success).toBe(false);
  });
});
