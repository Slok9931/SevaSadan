import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  isStaffRole,
  type AuthSession,
  type PilgrimCodeRequest,
  type PilgrimCodeVerify,
} from '@sevasadan/shared';
import type { AppConfig } from '../../config/app-config.schema';
import { errors } from '../../lib/errors';
import type { EmailSender } from '../../lib/email/email-sender';
import type {
  CodeRepository,
  GoogleVerifier,
  RefreshTokenRepository,
  UserRecord,
  UserRepository,
} from './auth.ports';
import { resolveStaffRole } from './role-resolver';
import {
  generateOpaqueToken,
  hashToken,
  REFRESH_TOKEN_TTL_MS,
  type TokenService,
} from './token.service';

export const CODE_TTL_SECONDS = 10 * 60;
export const CODE_RESEND_AFTER_SECONDS = 60;
export const MAX_CODES_PER_HOUR = 5;
export const MAX_CODE_ATTEMPTS = 5;

export interface AuthServiceDeps {
  users: UserRepository;
  refreshTokens: RefreshTokenRepository;
  codes: CodeRepository;
  tokens: TokenService;
  emailSender: EmailSender;
  /** Null when Google sign-in has not been configured yet. */
  google: GoogleVerifier | null;
  staffEmails: AppConfig['staffEmails'];
  otpSecret: string;
  now?: () => Date;
  generateCode?: () => string;
}

export interface SessionResult {
  session: AuthSession;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export function createAuthService(deps: AuthServiceDeps) {
  const now = deps.now ?? (() => new Date());
  const generateCode = deps.generateCode ?? (() => String(randomInt(100_000, 1_000_000)));

  const hashCode = (email: string, code: string) =>
    createHmac('sha256', deps.otpSecret).update(`${email}:${code}`).digest('hex');

  const toAuthUser = (user: UserRecord): AuthSession['user'] => ({
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    phone: user.phone,
    phoneVerified: user.phoneVerified,
  });

  async function startSession(
    user: UserRecord,
    familyId: string = randomUUID(),
  ): Promise<SessionResult> {
    const refreshToken = generateOpaqueToken();
    const refreshExpiresAt = new Date(now().getTime() + REFRESH_TOKEN_TTL_MS);
    await deps.refreshTokens.create({
      userId: user.id,
      familyId,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiresAt,
    });
    const accessToken = await deps.tokens.signAccessToken({ userId: user.id, role: user.role });
    return { session: { accessToken, user: toAuthUser(user) }, refreshToken, refreshExpiresAt };
  }

  function assertActive(user: UserRecord): void {
    if (user.status === 'BLOCKED') throw errors.forbidden('This account has been blocked');
  }

  return {
    async loginWithGoogle(credential: string): Promise<SessionResult> {
      if (!deps.google) throw errors.serviceUnavailable('Google sign-in has not been set up yet');

      const identity = await deps.google.verify(credential);
      if (!identity.emailVerified)
        throw errors.forbidden('Your Google email address is not verified');

      const role = resolveStaffRole(identity.email, deps.staffEmails);
      if (!role) throw errors.forbidden('This Google account is not authorised for staff access');

      const user = await deps.users.upsertStaff({
        email: identity.email.toLowerCase(),
        name: identity.name,
        googleSub: identity.subject,
        role,
      });
      assertActive(user);
      return startSession(user);
    },

    async requestPilgrimCode(input: PilgrimCodeRequest) {
      const current = now();
      const hourAgo = new Date(current.getTime() - 60 * 60 * 1000);
      if ((await deps.codes.countSince(input.email, hourAgo)) >= MAX_CODES_PER_HOUR) {
        throw errors.tooManyRequests('Too many codes requested. Please try again in an hour');
      }

      const latest = await deps.codes.findLatest(input.email);
      if (latest) {
        const waitSeconds =
          CODE_RESEND_AFTER_SECONDS -
          Math.floor((current.getTime() - latest.createdAt.getTime()) / 1000);
        if (waitSeconds > 0) {
          throw errors.tooManyRequests(
            `Please wait ${waitSeconds} seconds before asking for a new code`,
          );
        }
      }

      const code = generateCode();
      await deps.codes.create({
        email: input.email,
        phone: input.phone,
        name: input.name,
        codeHash: hashCode(input.email, code),
        expiresAt: new Date(current.getTime() + CODE_TTL_SECONDS * 1000),
      });

      await deps.emailSender.send({
        to: input.email,
        subject: `Your SevaSadan code: ${code} / आपका सेवासदन कोड: ${code}`,
        text: [
          `Hello ${input.name},`,
          '',
          `Your SevaSadan sign-in code is ${code}. It is valid for 10 minutes. Please do not share it with anyone.`,
          '',
          `नमस्ते ${input.name},`,
          '',
          `आपका सेवासदन साइन-इन कोड ${code} है। यह 10 मिनट तक मान्य है। कृपया इसे किसी के साथ साझा न करें।`,
          '',
          'बिहारी जी मित्र मंडल / Bihari Ji Mitra Mandal',
        ].join('\n'),
      });

      return { expiresInSeconds: CODE_TTL_SECONDS, resendAfterSeconds: CODE_RESEND_AFTER_SECONDS };
    },

    async verifyPilgrimCode(input: PilgrimCodeVerify): Promise<SessionResult> {
      const record = await deps.codes.findLatest(input.email);
      const invalid = errors.badRequest(
        'That code is not valid or has expired. Please request a new one',
      );
      if (!record || record.consumedAt || record.expiresAt <= now()) throw invalid;
      if (record.attempts >= MAX_CODE_ATTEMPTS) {
        throw errors.tooManyRequests('Too many wrong attempts. Please request a new code');
      }

      const expected = Buffer.from(record.codeHash);
      const given = Buffer.from(hashCode(input.email, input.code));
      if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
        await deps.codes.incrementAttempts(record.id);
        throw errors.badRequest('Incorrect code. Please check and try again');
      }

      await deps.codes.consume(record.id);
      const user = await deps.users.upsertPilgrim({
        email: record.email,
        name: record.name,
        phone: record.phone,
      });
      assertActive(user);
      return startSession(user);
    },

    /** Swaps a refresh token for a new session. Each refresh token works exactly once. */
    async refresh(rawToken: string): Promise<SessionResult> {
      const stored = await deps.refreshTokens.findByHash(hashToken(rawToken));
      if (!stored) throw errors.unauthorized();

      if (stored.revokedAt) {
        // A used token came back: assume it was stolen and end every session in its family.
        await deps.refreshTokens.revokeFamily(stored.familyId);
        throw errors.unauthorized();
      }
      if (stored.expiresAt <= now()) throw errors.unauthorized();

      const user = await deps.users.findById(stored.userId);
      if (!user || user.status === 'BLOCKED') {
        await deps.refreshTokens.revokeFamily(stored.familyId);
        throw errors.unauthorized();
      }

      let current = user;
      if (isStaffRole(user.role)) {
        // Staff access follows the config file, so removing an email ends the session.
        const role = user.email ? resolveStaffRole(user.email, deps.staffEmails) : null;
        if (!role) {
          await deps.refreshTokens.revokeFamily(stored.familyId);
          throw errors.forbidden('Staff access has been removed for this account');
        }
        if (role !== user.role) {
          await deps.users.updateRole(user.id, role);
          current = { ...user, role };
        }
      }

      await deps.refreshTokens.revoke(stored.id);
      return startSession(current, stored.familyId);
    },

    async logout(rawToken: string | undefined): Promise<void> {
      if (!rawToken) return;
      const stored = await deps.refreshTokens.findByHash(hashToken(rawToken));
      if (stored) await deps.refreshTokens.revokeFamily(stored.familyId);
    },

    async getProfile(userId: string): Promise<AuthSession['user']> {
      const user = await deps.users.findById(userId);
      if (!user || user.status === 'BLOCKED') throw errors.unauthorized();
      return toAuthUser(user);
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
