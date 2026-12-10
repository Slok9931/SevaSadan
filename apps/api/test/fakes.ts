import { randomUUID } from 'node:crypto';
import type { StaffRole } from '@sevasadan/shared';
import type { EmailMessage, EmailSender } from '../src/lib/email/email-sender';
import type {
  CodeRecord,
  CodeRepository,
  GoogleIdentity,
  GoogleVerifier,
  RefreshTokenRecord,
  RefreshTokenRepository,
  UserRecord,
  UserRepository,
} from '../src/modules/auth/auth.ports';

export class FakeUserRepository implements UserRepository {
  readonly users = new Map<string, UserRecord & { googleSub?: string }>();

  async findById(id: string) {
    return this.users.get(id) ?? null;
  }

  async upsertStaff(input: { email: string; name: string; googleSub: string; role: StaffRole }) {
    const existing = [...this.users.values()].find(
      (user) => user.email === input.email && user.role === input.role,
    );
    const record: UserRecord = existing
      ? { ...existing, name: input.name, role: input.role }
      : {
          id: randomUUID(),
          role: input.role,
          name: input.name,
          email: input.email,
          phoneVerified: false,
          status: 'ACTIVE',
        };
    this.users.set(record.id, record);
    return record;
  }

  async updateRole(id: string, role: StaffRole) {
    const user = this.users.get(id);
    if (user) this.users.set(id, { ...user, role });
  }

  async upsertPilgrim(input: { email: string; name: string; phone: string }) {
    const existing = [...this.users.values()].find(
      (user) => user.email === input.email && user.role === 'PILGRIM',
    );
    const record: UserRecord = {
      id: existing?.id ?? randomUUID(),
      role: 'PILGRIM',
      name: input.name,
      email: input.email,
      phone: input.phone,
      phoneVerified: false,
      status: existing?.status ?? 'ACTIVE',
    };
    this.users.set(record.id, record);
    return record;
  }

  block(id: string) {
    const user = this.users.get(id);
    if (user) this.users.set(id, { ...user, status: 'BLOCKED' });
  }
}

export class FakeRefreshTokenRepository implements RefreshTokenRepository {
  readonly tokens = new Map<string, RefreshTokenRecord>();

  async create(input: Omit<RefreshTokenRecord, 'id' | 'revokedAt'>) {
    const record = { ...input, id: randomUUID() };
    this.tokens.set(record.id, record);
    return record;
  }

  async findByHash(tokenHash: string) {
    return [...this.tokens.values()].find((token) => token.tokenHash === tokenHash) ?? null;
  }

  async revoke(id: string) {
    const token = this.tokens.get(id);
    if (token) this.tokens.set(id, { ...token, revokedAt: new Date() });
  }

  async revokeFamily(familyId: string) {
    for (const token of this.tokens.values()) {
      if (token.familyId === familyId)
        this.tokens.set(token.id, { ...token, revokedAt: new Date() });
    }
  }

  activeCount() {
    return [...this.tokens.values()].filter((token) => !token.revokedAt).length;
  }
}

export class FakeCodeRepository implements CodeRepository {
  readonly codes: CodeRecord[] = [];

  constructor(private readonly now: () => Date) {}

  async create(input: Omit<CodeRecord, 'id' | 'attempts' | 'consumedAt' | 'createdAt'>) {
    const record: CodeRecord = { ...input, id: randomUUID(), attempts: 0, createdAt: this.now() };
    this.codes.push(record);
    return record;
  }

  async findLatest(email: string) {
    return [...this.codes].reverse().find((code) => code.email === email) ?? null;
  }

  async incrementAttempts(id: string) {
    const record = this.codes.find((code) => code.id === id);
    if (!record) return 0;
    record.attempts += 1;
    return record.attempts;
  }

  async consume(id: string) {
    const record = this.codes.find((code) => code.id === id);
    if (record) record.consumedAt = this.now();
  }

  async countSince(email: string, since: Date) {
    return this.codes.filter((code) => code.email === email && code.createdAt >= since).length;
  }
}

export class FakeEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];

  async send(message: EmailMessage) {
    this.sent.push(message);
  }
}

export class FakeGoogleVerifier implements GoogleVerifier {
  constructor(private readonly identities: Record<string, GoogleIdentity>) {}

  async verify(credential: string) {
    const identity = this.identities[credential];
    if (!identity) throw new Error('Invalid credential');
    return identity;
  }
}
