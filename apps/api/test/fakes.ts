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

// ---------- premises ----------
import type { Premises, PremisesInput, Room, RoomValues } from '@sevasadan/shared';
import { errors } from '../src/lib/errors';
import type { PremisesRepository, RoomRepository } from '../src/modules/premises/premises.ports';

const objectId = () => randomUUID().replace(/-/g, '').slice(0, 24);

export class FakePremisesRepository implements PremisesRepository {
  readonly items = new Map<string, Premises>();

  async list(options: { activeOnly: boolean }) {
    return [...this.items.values()].filter((item) => !options.activeOnly || item.isActive);
  }

  async findById(id: string) {
    return this.items.get(id) ?? null;
  }

  async create(input: PremisesInput) {
    const stamp = new Date().toISOString();
    const record: Premises = { id: objectId(), ...input, createdAt: stamp, updatedAt: stamp };
    this.items.set(record.id, record);
    return record;
  }

  async update(id: string, input: PremisesInput) {
    const existing = this.items.get(id);
    if (!existing) return null;
    const record: Premises = { ...existing, ...input, updatedAt: new Date().toISOString() };
    this.items.set(id, record);
    return record;
  }
}

export class FakeRoomRepository implements RoomRepository {
  readonly items = new Map<string, Room>();

  async listByPremises(premisesId: string) {
    return [...this.items.values()].filter((room) => room.premisesId === premisesId);
  }

  private numberTaken(premisesId: string, number: string, exceptId?: string) {
    return [...this.items.values()].some(
      (room) => room.premisesId === premisesId && room.number === number && room.id !== exceptId,
    );
  }

  async create(premisesId: string, input: RoomValues) {
    if (this.numberTaken(premisesId, input.number))
      throw errors.conflict('Room number already exists');
    const stamp = new Date().toISOString();
    const record: Room = {
      id: objectId(),
      premisesId,
      ...input,
      createdAt: stamp,
      updatedAt: stamp,
    };
    this.items.set(record.id, record);
    return record;
  }

  async update(premisesId: string, roomId: string, input: RoomValues) {
    const existing = this.items.get(roomId);
    if (!existing || existing.premisesId !== premisesId) return null;
    if (this.numberTaken(premisesId, input.number, roomId))
      throw errors.conflict('Room number already exists');
    const record: Room = { ...existing, ...input, updatedAt: new Date().toISOString() };
    this.items.set(roomId, record);
    return record;
  }

  async delete(premisesId: string, roomId: string) {
    const existing = this.items.get(roomId);
    if (!existing || existing.premisesId !== premisesId) return false;
    return this.items.delete(roomId);
  }
}
