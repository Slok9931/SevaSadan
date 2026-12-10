import { describe, expect, it } from 'vitest';
import { PERMISSIONS, ROLES, hasPermission, isStaffRole } from './roles';

describe('role permissions', () => {
  it('gives the super admin every permission', () => {
    for (const permission of PERMISSIONS)
      expect(hasPermission('SUPER_ADMIN', permission)).toBe(true);
  });

  it('lets a pilgrim book and donate but not run the desk', () => {
    expect(hasPermission('PILGRIM', 'booking:create')).toBe(true);
    expect(hasPermission('PILGRIM', 'donation:create')).toBe(true);
    expect(hasPermission('PILGRIM', 'stay:check_in')).toBe(false);
    expect(hasPermission('PILGRIM', 'booking:read_all')).toBe(false);
  });

  it('lets reception run the desk but not see donations or reports', () => {
    expect(hasPermission('RECEPTIONIST', 'stay:check_in')).toBe(true);
    expect(hasPermission('RECEPTIONIST', 'walkin:create')).toBe(true);
    expect(hasPermission('RECEPTIONIST', 'room:read')).toBe(true);
    expect(hasPermission('RECEPTIONIST', 'room:manage')).toBe(false);
    expect(hasPermission('RECEPTIONIST', 'donation:read_all')).toBe(false);
    expect(hasPermission('RECEPTIONIST', 'report:view')).toBe(false);
  });

  it('lets the trust admin manage premises, donations and reports', () => {
    expect(hasPermission('TRUST_ADMIN', 'premises:manage')).toBe(true);
    expect(hasPermission('TRUST_ADMIN', 'donation:export')).toBe(true);
    expect(hasPermission('TRUST_ADMIN', 'report:view')).toBe(true);
    expect(hasPermission('TRUST_ADMIN', 'settings:manage')).toBe(false);
  });

  it('lists every permission exactly once', () => {
    expect(new Set(PERMISSIONS).size).toBe(PERMISSIONS.length);
  });

  it('never grants a lower role something a higher role lacks', () => {
    const order = ['PILGRIM', 'RECEPTIONIST', 'TRUST_ADMIN', 'SUPER_ADMIN'] as const;
    for (let i = 0; i < order.length - 1; i += 1) {
      for (const permission of PERMISSIONS) {
        if (hasPermission(order[i]!, permission)) {
          expect(hasPermission(order[i + 1]!, permission)).toBe(true);
        }
      }
    }
  });

  it('identifies staff roles', () => {
    expect(ROLES.filter(isStaffRole)).toEqual(['SUPER_ADMIN', 'TRUST_ADMIN', 'RECEPTIONIST']);
  });
});
