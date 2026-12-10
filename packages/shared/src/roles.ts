export const ROLES = ['SUPER_ADMIN', 'TRUST_ADMIN', 'RECEPTIONIST', 'PILGRIM'] as const;
export type Role = (typeof ROLES)[number];

/** Roles whose members sign in with a Google account listed in the API config. */
export const STAFF_ROLES = ['SUPER_ADMIN', 'TRUST_ADMIN', 'RECEPTIONIST'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const PERMISSIONS = [
  'premises:manage',
  'room:read',
  'room:manage',
  'notice:manage',
  'booking:create',
  'booking:read_own',
  'booking:cancel_own',
  'booking:read_all',
  'booking:manage',
  'walkin:create',
  'stay:check_in',
  'stay:check_out',
  'pilgrim:read',
  'donation:create',
  'donation:read_own',
  'donation:read_all',
  'donation:export',
  'report:view',
  'audit:view',
  'settings:manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const PILGRIM_PERMISSIONS: readonly Permission[] = [
  'booking:create',
  'booking:read_own',
  'booking:cancel_own',
  'donation:create',
  'donation:read_own',
];

const RECEPTIONIST_PERMISSIONS: readonly Permission[] = [
  ...PILGRIM_PERMISSIONS,
  'room:read',
  'booking:read_all',
  'booking:manage',
  'walkin:create',
  'stay:check_in',
  'stay:check_out',
  'pilgrim:read',
];

const TRUST_ADMIN_PERMISSIONS: readonly Permission[] = [
  ...RECEPTIONIST_PERMISSIONS,
  'premises:manage',
  'room:manage',
  'notice:manage',
  'donation:read_all',
  'donation:export',
  'report:view',
  'audit:view',
];

/** Single source of truth for what each role may do. The API enforces it; the UI mirrors it. */
export const ROLE_PERMISSIONS: Readonly<Record<Role, ReadonlySet<Permission>>> = {
  PILGRIM: new Set(PILGRIM_PERMISSIONS),
  RECEPTIONIST: new Set(RECEPTIONIST_PERMISSIONS),
  TRUST_ADMIN: new Set(TRUST_ADMIN_PERMISSIONS),
  SUPER_ADMIN: new Set(PERMISSIONS),
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function isStaffRole(role: Role): role is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(role);
}
