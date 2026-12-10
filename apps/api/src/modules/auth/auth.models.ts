import { ROLES } from '@sevasadan/shared';
import { model, Schema } from 'mongoose';

const userSchema = new Schema(
  {
    role: { type: String, enum: ROLES, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String },
    phoneVerifiedAt: { type: Date },
    googleSub: { type: String },
    status: { type: String, enum: ['ACTIVE', 'BLOCKED'], default: 'ACTIVE' },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);
// One account per role and email. A staff member and a pilgrim may share an email address.
userSchema.index(
  { role: 1, email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
);

const refreshTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
  },
  { timestamps: true },
);
// Expired sessions are deleted automatically, which also keeps the free database small.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const signInCodeSchema = new Schema(
  {
    email: { type: String, required: true, index: true },
    phone: { type: String, required: true },
    name: { type: String, required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    consumedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
signInCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

export const UserModel = model('User', userSchema);
export const RefreshTokenModel = model('RefreshToken', refreshTokenSchema);
export const SignInCodeModel = model('SignInCode', signInCodeSchema);
