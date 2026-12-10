import { beforeEach, describe, expect, it } from 'vitest';
import {
  FakeCodeRepository,
  FakeEmailSender,
  FakeGoogleVerifier,
  FakeRefreshTokenRepository,
  FakeUserRepository,
} from '../../../test/fakes';
import { createAuthService, MAX_CODE_ATTEMPTS } from './auth.service';
import { createTokenService } from './token.service';

const SECRET = 'a-test-secret-that-is-long-enough-for-hs256';
const staffEmails = {
  SUPER_ADMIN: ['owner@example.com'],
  TRUST_ADMIN: ['trustee@example.com'],
  RECEPTIONIST: ['desk@example.com'],
};

function setup(emails = staffEmails, options = { googleConfigured: true }) {
  let clock = new Date('2026-12-10T10:00:00Z');
  const now = () => clock;
  const users = new FakeUserRepository();
  const refreshTokens = new FakeRefreshTokenRepository();
  const codes = new FakeCodeRepository(now);
  const emailSender = new FakeEmailSender();
  const google = new FakeGoogleVerifier({
    owner: { email: 'Owner@Example.com', emailVerified: true, name: 'Owner', subject: 'g1' },
    desk: { email: 'desk@example.com', emailVerified: true, name: 'Desk', subject: 'g2' },
    stranger: {
      email: 'stranger@example.com',
      emailVerified: true,
      name: 'Stranger',
      subject: 'g3',
    },
    unverified: { email: 'desk@example.com', emailVerified: false, name: 'Desk', subject: 'g2' },
  });
  const service = createAuthService({
    users,
    refreshTokens,
    codes,
    emailSender,
    google: options.googleConfigured ? google : null,
    tokens: createTokenService(SECRET),
    staffEmails: emails,
    otpSecret: 'otp-secret-otp-secret-otp-secret-otp',
    now,
    generateCode: () => '123456',
  });
  return {
    service,
    users,
    refreshTokens,
    codes,
    emailSender,
    advance: (ms: number) => (clock = new Date(clock.getTime() + ms)),
  };
}

const pilgrim = { name: 'Ramesh Kumar', phone: '+919876543210', email: 'ramesh@example.com' };

describe('staff sign-in with Google', () => {
  it('gives the role listed in the config, ignoring email case', async () => {
    const { service } = setup();
    const { session } = await service.loginWithGoogle('owner');
    expect(session.user.role).toBe('SUPER_ADMIN');
    expect(session.user.email).toBe('owner@example.com');
    expect(session.accessToken).toBeTruthy();
  });

  it('refuses an account that is not listed or whose email is unverified', async () => {
    const { service } = setup();
    await expect(service.loginWithGoogle('stranger')).rejects.toMatchObject({ status: 403 });
    await expect(service.loginWithGoogle('unverified')).rejects.toMatchObject({ status: 403 });
  });

  it('reports that sign-in is unavailable when Google is not configured', async () => {
    const { service } = setup({ ...staffEmails }, { googleConfigured: false });
    await expect(service.loginWithGoogle('anything')).rejects.toMatchObject({ status: 503 });
  });
});

describe('refresh tokens', () => {
  it('rotates: the old token stops working once replaced', async () => {
    const { service } = setup();
    const first = await service.loginWithGoogle('desk');
    const second = await service.refresh(first.refreshToken);
    expect(second.refreshToken).not.toBe(first.refreshToken);
    await expect(service.refresh(first.refreshToken)).rejects.toMatchObject({ status: 401 });
  });

  it('ends the whole session family when an old token is replayed', async () => {
    const { service, refreshTokens } = setup();
    const first = await service.loginWithGoogle('desk');
    const second = await service.refresh(first.refreshToken);
    await expect(service.refresh(first.refreshToken)).rejects.toBeTruthy();
    expect(refreshTokens.activeCount()).toBe(0);
    await expect(service.refresh(second.refreshToken)).rejects.toMatchObject({ status: 401 });
  });

  it('ends staff access when the email is removed from the config', async () => {
    const editableConfig = { ...staffEmails, RECEPTIONIST: ['desk@example.com'] };
    const { service } = setup(editableConfig);
    const { refreshToken } = await service.loginWithGoogle('desk');

    editableConfig.RECEPTIONIST = [];
    await expect(service.refresh(refreshToken)).rejects.toMatchObject({ status: 403 });
  });

  it('rejects an expired refresh token and an unknown one', async () => {
    const { service, advance } = setup();
    const { refreshToken } = await service.loginWithGoogle('desk');
    advance(31 * 24 * 60 * 60 * 1000);
    await expect(service.refresh(refreshToken)).rejects.toMatchObject({ status: 401 });
    await expect(service.refresh('not-a-real-token')).rejects.toMatchObject({ status: 401 });
  });

  it('logout revokes the session', async () => {
    const { service } = setup();
    const { refreshToken } = await service.loginWithGoogle('desk');
    await service.logout(refreshToken);
    await expect(service.refresh(refreshToken)).rejects.toMatchObject({ status: 401 });
  });
});

describe('pilgrim sign-in with an emailed code', () => {
  it('emails a code and signs the pilgrim in when it is entered', async () => {
    const { service, emailSender } = setup();
    const sent = await service.requestPilgrimCode(pilgrim);
    expect(sent.expiresInSeconds).toBe(600);
    expect(emailSender.sent).toHaveLength(1);
    expect(emailSender.sent[0]!.to).toBe('ramesh@example.com');
    expect(emailSender.sent[0]!.text).toContain('123456');

    const { session } = await service.verifyPilgrimCode({ email: pilgrim.email, code: '123456' });
    expect(session.user).toMatchObject({
      role: 'PILGRIM',
      name: 'Ramesh Kumar',
      phone: '+919876543210',
      phoneVerified: false,
    });
  });

  it('never grants a staff role through the pilgrim route', async () => {
    const { service } = setup();
    await service.requestPilgrimCode({ ...pilgrim, email: 'owner@example.com' });
    const { session } = await service.verifyPilgrimCode({
      email: 'owner@example.com',
      code: '123456',
    });
    expect(session.user.role).toBe('PILGRIM');
  });

  it('rejects a wrong code and locks the code after too many attempts', async () => {
    const { service } = setup();
    await service.requestPilgrimCode(pilgrim);
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
      await expect(
        service.verifyPilgrimCode({ email: pilgrim.email, code: '000000' }),
      ).rejects.toMatchObject({ status: 400 });
    }
    await expect(
      service.verifyPilgrimCode({ email: pilgrim.email, code: '123456' }),
    ).rejects.toMatchObject({ status: 429 });
  });

  it('rejects an expired or already used code', async () => {
    const { service, advance } = setup();
    await service.requestPilgrimCode(pilgrim);
    advance(11 * 60 * 1000);
    await expect(
      service.verifyPilgrimCode({ email: pilgrim.email, code: '123456' }),
    ).rejects.toMatchObject({ status: 400 });

    await service.requestPilgrimCode(pilgrim);
    await service.verifyPilgrimCode({ email: pilgrim.email, code: '123456' });
    await expect(
      service.verifyPilgrimCode({ email: pilgrim.email, code: '123456' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('makes the pilgrim wait before asking for another code, and caps codes per hour', async () => {
    const { service, advance } = setup();
    await service.requestPilgrimCode(pilgrim);
    await expect(service.requestPilgrimCode(pilgrim)).rejects.toMatchObject({ status: 429 });

    for (let i = 0; i < 4; i += 1) {
      advance(61 * 1000);
      await service.requestPilgrimCode(pilgrim);
    }
    advance(61 * 1000);
    await expect(service.requestPilgrimCode(pilgrim)).rejects.toMatchObject({ status: 429 });
  });

  it('refuses a blocked pilgrim', async () => {
    const { service, users } = setup();
    await service.requestPilgrimCode(pilgrim);
    const { session } = await service.verifyPilgrimCode({ email: pilgrim.email, code: '123456' });
    users.block(session.user.id);
    await expect(service.getProfile(session.user.id)).rejects.toMatchObject({ status: 401 });
  });
});
