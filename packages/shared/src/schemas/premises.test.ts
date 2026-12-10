import { describe, expect, it } from 'vitest';
import { premisesInputSchema, roomInputSchema } from './premises';

describe('premisesInputSchema', () => {
  const valid = {
    name: { en: 'Main Guest House', hi: 'मुख्य अतिथि गृह' },
    address: { en: 'Temple Road', hi: 'मंदिर मार्ग' },
  };

  it('accepts a premises with no phone and defaults to active', () => {
    const parsed = premisesInputSchema.parse({ ...valid, contactPhone: '' });
    expect(parsed.isActive).toBe(true);
    expect(parsed.contactPhone).toBeUndefined();
  });

  it('normalises a phone number', () => {
    expect(premisesInputSchema.parse({ ...valid, contactPhone: '98765 43210' }).contactPhone).toBe(
      '+919876543210',
    );
  });

  it('requires both languages', () => {
    expect(
      premisesInputSchema.safeParse({ ...valid, name: { en: 'Only English', hi: '' } }).success,
    ).toBe(false);
  });
});

describe('roomInputSchema', () => {
  it('coerces numbers from form strings and applies defaults', () => {
    const parsed = roomInputSchema.parse({
      number: ' 101 ',
      type: 'ROOM',
      capacity: '4',
      floor: '',
    });
    expect(parsed).toMatchObject({ number: '101', capacity: 4, status: 'AVAILABLE' });
    expect(parsed.floor).toBeUndefined();
  });

  it('rejects a zero capacity and an unknown type', () => {
    expect(roomInputSchema.safeParse({ number: '1', type: 'ROOM', capacity: 0 }).success).toBe(
      false,
    );
    expect(roomInputSchema.safeParse({ number: '1', type: 'SUITE', capacity: 2 }).success).toBe(
      false,
    );
  });
});
