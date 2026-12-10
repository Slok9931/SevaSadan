import { describe, expect, it } from 'vitest';
import { pilgrimCodeRequestSchema, pilgrimCodeVerifySchema } from './auth';

describe('pilgrim sign-in schemas', () => {
  it('normalises the phone and email in a code request', () => {
    const parsed = pilgrimCodeRequestSchema.parse({
      name: '  Ramesh Kumar ',
      phone: '98765 43210',
      email: 'Ramesh@Example.com',
    });
    expect(parsed).toEqual({
      name: 'Ramesh Kumar',
      phone: '+919876543210',
      email: 'ramesh@example.com',
    });
  });

  it('accepts only a 6-digit code', () => {
    expect(pilgrimCodeVerifySchema.safeParse({ email: 'a@b.co', code: '123456' }).success).toBe(
      true,
    );
    expect(pilgrimCodeVerifySchema.safeParse({ email: 'a@b.co', code: '12345' }).success).toBe(
      false,
    );
    expect(pilgrimCodeVerifySchema.safeParse({ email: 'a@b.co', code: 'abcdef' }).success).toBe(
      false,
    );
  });
});
