import type { Role, StaffRole } from '@sevasadan/shared';
import type { HydratedDocument } from 'mongoose';
import type {
  CodeRecord,
  CodeRepository,
  RefreshTokenRecord,
  RefreshTokenRepository,
  UserRecord,
  UserRepository,
} from './auth.ports';
import { RefreshTokenModel, SignInCodeModel, UserModel } from './auth.models';

type UserDoc = HydratedDocument<{
  role: Role;
  name: string;
  email?: string | null;
  phone?: string | null;
  phoneVerifiedAt?: Date | null;
  status: 'ACTIVE' | 'BLOCKED';
}>;

function toUser(doc: UserDoc): UserRecord {
  return {
    id: doc.id as string,
    role: doc.role,
    name: doc.name,
    email: doc.email ?? undefined,
    phone: doc.phone ?? undefined,
    phoneVerified: Boolean(doc.phoneVerifiedAt),
    status: doc.status,
  };
}

export class MongoUserRepository implements UserRepository {
  async findById(id: string) {
    const doc = await UserModel.findById(id);
    return doc ? toUser(doc as unknown as UserDoc) : null;
  }

  async upsertStaff(input: { email: string; name: string; googleSub: string; role: StaffRole }) {
    const doc = await UserModel.findOneAndUpdate(
      { role: input.role, email: input.email },
      {
        $set: { name: input.name, googleSub: input.googleSub, lastLoginAt: new Date() },
        $setOnInsert: { role: input.role, email: input.email },
      },
      { upsert: true, new: true },
    );
    return toUser(doc as unknown as UserDoc);
  }

  async updateRole(id: string, role: StaffRole) {
    await UserModel.updateOne({ _id: id }, { $set: { role } });
  }

  async upsertPilgrim(input: { email: string; name: string; phone: string }) {
    const doc = await UserModel.findOneAndUpdate(
      { role: 'PILGRIM', email: input.email },
      {
        // The phone is stored as contact information. It is not verified by an emailed code.
        $set: { name: input.name, phone: input.phone, lastLoginAt: new Date() },
        $setOnInsert: { role: 'PILGRIM', email: input.email },
      },
      { upsert: true, new: true },
    );
    return toUser(doc as unknown as UserDoc);
  }
}

export class MongoRefreshTokenRepository implements RefreshTokenRepository {
  private static toRecord(doc: {
    id: string;
    userId: unknown;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
    revokedAt?: Date | null;
  }): RefreshTokenRecord {
    return {
      id: doc.id,
      userId: String(doc.userId),
      familyId: doc.familyId,
      tokenHash: doc.tokenHash,
      expiresAt: doc.expiresAt,
      revokedAt: doc.revokedAt ?? undefined,
    };
  }

  async create(input: { userId: string; familyId: string; tokenHash: string; expiresAt: Date }) {
    return MongoRefreshTokenRepository.toRecord(await RefreshTokenModel.create(input));
  }

  async findByHash(tokenHash: string) {
    const doc = await RefreshTokenModel.findOne({ tokenHash });
    return doc ? MongoRefreshTokenRepository.toRecord(doc) : null;
  }

  async revoke(id: string) {
    await RefreshTokenModel.updateOne(
      { _id: id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }

  async revokeFamily(familyId: string) {
    await RefreshTokenModel.updateMany(
      { familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
}

export class MongoCodeRepository implements CodeRepository {
  private static toRecord(doc: {
    id: string;
    email: string;
    phone: string;
    name: string;
    codeHash: string;
    expiresAt: Date;
    attempts: number;
    consumedAt?: Date | null;
    createdAt: Date;
  }): CodeRecord {
    return {
      id: doc.id,
      email: doc.email,
      phone: doc.phone,
      name: doc.name,
      codeHash: doc.codeHash,
      expiresAt: doc.expiresAt,
      attempts: doc.attempts,
      consumedAt: doc.consumedAt ?? undefined,
      createdAt: doc.createdAt,
    };
  }

  async create(input: Omit<CodeRecord, 'id' | 'attempts' | 'consumedAt' | 'createdAt'>) {
    return MongoCodeRepository.toRecord(await SignInCodeModel.create(input));
  }

  async findLatest(email: string) {
    const doc = await SignInCodeModel.findOne({ email }).sort({ createdAt: -1 });
    return doc ? MongoCodeRepository.toRecord(doc) : null;
  }

  async incrementAttempts(id: string) {
    const doc = await SignInCodeModel.findByIdAndUpdate(
      id,
      { $inc: { attempts: 1 } },
      { new: true },
    );
    return doc?.attempts ?? 0;
  }

  async consume(id: string) {
    await SignInCodeModel.updateOne({ _id: id }, { $set: { consumedAt: new Date() } });
  }

  countSince(email: string, since: Date) {
    return SignInCodeModel.countDocuments({ email, createdAt: { $gte: since } });
  }
}
