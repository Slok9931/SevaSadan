import type { Role } from '@sevasadan/shared';
import { createApp } from '../src/app';
import type { Container } from '../src/container';
import { createAuthService } from '../src/modules/auth/auth.service';
import { createTokenService } from '../src/modules/auth/token.service';
import { createPremisesService } from '../src/modules/premises/premises.service';
import {
  FakeCodeRepository,
  FakeEmailSender,
  FakeGoogleVerifier,
  FakePremisesRepository,
  FakeRefreshTokenRepository,
  FakeRoomRepository,
  FakeUserRepository,
} from './fakes';

export const TEST_STAFF_EMAILS = {
  SUPER_ADMIN: ['owner@example.com'],
  TRUST_ADMIN: ['trustee@example.com'],
  RECEPTIONIST: ['desk@example.com'],
};

/** The app wired with in-memory repositories, so route tests need no database. */
export function buildTestApp() {
  const now = () => new Date();
  const emailSender = new FakeEmailSender();
  const tokens = createTokenService(process.env.JWT_ACCESS_SECRET ?? '');
  const auth = createAuthService({
    users: new FakeUserRepository(),
    refreshTokens: new FakeRefreshTokenRepository(),
    codes: new FakeCodeRepository(now),
    emailSender,
    google: new FakeGoogleVerifier({
      'desk-credential-0000000000': {
        email: 'desk@example.com',
        emailVerified: true,
        name: 'Desk',
        subject: 'g2',
      },
      'stranger-credential-00000000': {
        email: 'stranger@example.com',
        emailVerified: true,
        name: 'Stranger',
        subject: 'g3',
      },
    }),
    tokens,
    staffEmails: TEST_STAFF_EMAILS,
    otpSecret: process.env.OTP_SECRET ?? '',
    generateCode: () => '123456',
  });
  const premises = createPremisesService({
    premises: new FakePremisesRepository(),
    rooms: new FakeRoomRepository(),
  });
  const container: Container = { tokens, auth, premises };

  return {
    app: createApp(container),
    emailSender,
    /** An Authorization header for a user with the given role. */
    async bearer(role: Role) {
      return `Bearer ${await tokens.signAccessToken({ userId: `test-${role}`, role })}`;
    },
  };
}
