import type { Role, StaffRole } from '@sevasadan/shared';

export interface UserRecord {
  id: string;
  role: Role;
  name: string;
  email?: string;
  phone?: string;
  phoneVerified: boolean;
  status: 'ACTIVE' | 'BLOCKED';
}

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  /** Creates the staff account on first sign-in, otherwise refreshes its name and role. */
  upsertStaff(input: {
    email: string;
    name: string;
    googleSub: string;
    role: StaffRole;
  }): Promise<UserRecord>;
  updateRole(id: string, role: StaffRole): Promise<void>;
  /** Pilgrim accounts are identified by their verified email. */
  upsertPilgrim(input: { email: string; name: string; phone: string }): Promise<UserRecord>;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt?: Date;
}

export interface RefreshTokenRepository {
  create(input: {
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord>;
  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  revoke(id: string): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
}

export interface CodeRecord {
  id: string;
  email: string;
  phone: string;
  name: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  consumedAt?: Date;
  createdAt: Date;
}

export interface CodeRepository {
  create(
    input: Omit<CodeRecord, 'id' | 'attempts' | 'consumedAt' | 'createdAt'>,
  ): Promise<CodeRecord>;
  findLatest(email: string): Promise<CodeRecord | null>;
  incrementAttempts(id: string): Promise<number>;
  consume(id: string): Promise<void>;
  countSince(email: string, since: Date): Promise<number>;
}

export interface GoogleIdentity {
  email: string;
  emailVerified: boolean;
  name: string;
  subject: string;
}

export interface GoogleVerifier {
  verify(credential: string): Promise<GoogleIdentity>;
}
