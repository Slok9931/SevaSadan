import { describe, expect, it } from 'vitest';
import { verhoeffCheckDigit } from '../utils/verhoeff';
import { bookingInputSchema, walkInInputSchema } from './booking';

const id = 'a'.repeat(24);
const valid = {
  premisesId: id,
  arrivalDate: '2026-12-20',
  departureDate: '2026-12-22',
  adults: '2',
};

describe('bookingInputSchema', () => {
  it('coerces form strings and defaults children to zero', () => {
    expect(bookingInputSchema.parse({ ...valid, aadhaarNumber: '' })).toMatchObject({
      adults: 2,
      children: 0,
      aadhaarNumber: undefined,
    });
  });

  it('requires departure after arrival and real dates', () => {
    expect(bookingInputSchema.safeParse({ ...valid, departureDate: '2026-12-20' }).success).toBe(
      false,
    );
    expect(bookingInputSchema.safeParse({ ...valid, arrivalDate: '2026-02-31' }).success).toBe(
      false,
    );
  });

  it('needs at least one adult', () => {
    expect(bookingInputSchema.safeParse({ ...valid, adults: 0 }).success).toBe(false);
  });

  it('accepts an optional Aadhaar number with a valid checksum and rejects a wrong one', () => {
    const base = '23456789012';
    const good = `${base}${verhoeffCheckDigit(base)}`;
    expect(bookingInputSchema.parse({ ...valid, aadhaarNumber: good }).aadhaarNumber).toBe(good);
    const bad = `${base}${(verhoeffCheckDigit(base) + 1) % 10}`;
    expect(bookingInputSchema.safeParse({ ...valid, aadhaarNumber: bad }).success).toBe(false);
  });
});

describe('walkInInputSchema', () => {
  it('needs rooms and applies defaults', () => {
    const parsed = walkInInputSchema.parse({
      premisesId: id,
      name: 'Sita Devi',
      phone: '9876543210',
      adults: 3,
      roomIds: [id],
    });
    expect(parsed).toMatchObject({ nights: 1, children: 0, phone: '+919876543210' });
    expect(walkInInputSchema.safeParse({ ...parsed, roomIds: [] }).success).toBe(false);
  });
});
