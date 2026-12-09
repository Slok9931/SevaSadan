import { describe, expect, it } from 'vitest';
import {
  aadhaarNumberSchema,
  emailSchema,
  indianPhoneSchema,
  paginationQuerySchema,
} from './common';
import { verhoeffCheckDigit } from '../utils/verhoeff';

describe('indianPhoneSchema', () => {
  it.each(['9876543210', '+91 98765 43210', '09876543210', '91-9876543210'])(
    'normalises %s',
    (input) => {
      expect(indianPhoneSchema.parse(input)).toBe('+919876543210');
    },
  );

  it.each(['1234567890', '98765', '+1 9876543210', 'abcdefghij'])('rejects %s', (input) => {
    expect(indianPhoneSchema.safeParse(input).success).toBe(false);
  });
});

describe('aadhaarNumberSchema', () => {
  const base = '23456789012';
  const valid = `${base}${verhoeffCheckDigit(base)}`;

  it('accepts a number with a valid checksum, with or without spaces', () => {
    expect(aadhaarNumberSchema.parse(valid)).toBe(valid);
    expect(
      aadhaarNumberSchema.parse(`${valid.slice(0, 4)} ${valid.slice(4, 8)} ${valid.slice(8)}`),
    ).toBe(valid);
  });

  it('rejects a bad checksum, a short number and a leading 0 or 1', () => {
    const wrong = `${base}${(verhoeffCheckDigit(base) + 1) % 10}`;
    expect(aadhaarNumberSchema.safeParse(wrong).success).toBe(false);
    expect(aadhaarNumberSchema.safeParse('1234').success).toBe(false);
    expect(aadhaarNumberSchema.safeParse('123456789012').success).toBe(false);
  });
});

describe('emailSchema', () => {
  it('trims and lower-cases', () => {
    expect(emailSchema.parse('  Trust.Admin@Example.COM ')).toBe('trust.admin@example.com');
  });
});

describe('paginationQuerySchema', () => {
  it('applies defaults and coerces strings', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ limit: 20 });
    expect(paginationQuerySchema.parse({ limit: '50' })).toEqual({ limit: 50 });
  });

  it('caps the limit', () => {
    expect(paginationQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});
