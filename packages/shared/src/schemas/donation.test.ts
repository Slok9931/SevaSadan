import { describe, expect, it } from 'vitest';
import { donationInputSchema, rupeesToPaise } from './donation';

describe('donationInputSchema', () => {
  const valid = { amountRupees: '501', donorName: ' Ramesh Kumar ', email: 'Ramesh@Example.com' };

  it('coerces the amount, tidies the details and treats blank optional fields as missing', () => {
    expect(donationInputSchema.parse({ ...valid, phone: '', note: '' })).toEqual({
      amountRupees: 501,
      donorName: 'Ramesh Kumar',
      email: 'ramesh@example.com',
      phone: undefined,
      note: undefined,
    });
  });

  it('normalises a phone number', () => {
    expect(donationInputSchema.parse({ ...valid, phone: '98765 43210' }).phone).toBe(
      '+919876543210',
    );
  });

  it('rejects zero, negative, fractional and absurd amounts', () => {
    for (const amountRupees of [0, -5, 10.5, 5_000_000]) {
      expect(donationInputSchema.safeParse({ ...valid, amountRupees }).success).toBe(false);
    }
  });
});

describe('rupeesToPaise', () => {
  it('converts without floating point drift', () => {
    expect(rupeesToPaise(1)).toBe(100);
    expect(rupeesToPaise(501)).toBe(50_100);
    expect(rupeesToPaise(1_000_000)).toBe(100_000_000);
  });
});
