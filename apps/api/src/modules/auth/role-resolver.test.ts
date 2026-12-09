import { describe, expect, it } from 'vitest';
import { resolveStaffRole } from './role-resolver';

const staffEmails = {
  SUPER_ADMIN: ['owner@example.com'],
  TRUST_ADMIN: ['trustee@example.com', 'owner@example.com'],
  RECEPTIONIST: ['desk@example.com'],
};

describe('resolveStaffRole', () => {
  it('returns the role for a listed email, ignoring case and spaces', () => {
    expect(resolveStaffRole('  Desk@Example.com ', staffEmails)).toBe('RECEPTIONIST');
    expect(resolveStaffRole('trustee@example.com', staffEmails)).toBe('TRUST_ADMIN');
  });

  it('gives the highest role when an email is listed more than once', () => {
    expect(resolveStaffRole('owner@example.com', staffEmails)).toBe('SUPER_ADMIN');
  });

  it('returns null for an unlisted email', () => {
    expect(resolveStaffRole('visitor@example.com', staffEmails)).toBeNull();
  });
});
