import { describe, expect, it } from 'vitest';
import { SignJWT } from 'jose';
import { createTokenService, generateOpaqueToken, hashToken } from './token.service';

const secret = 'a-test-secret-that-is-long-enough-for-hs256';

describe('access tokens', () => {
  const tokens = createTokenService(secret);

  it('round-trips the user id and role', async () => {
    const token = await tokens.signAccessToken({ userId: 'u1', role: 'RECEPTIONIST' });
    expect(await tokens.verifyAccessToken(token)).toEqual({ userId: 'u1', role: 'RECEPTIONIST' });
  });

  it('rejects a token signed with another secret', async () => {
    const other = createTokenService('another-secret-that-is-also-long-enough-ok');
    const token = await other.signAccessToken({ userId: 'u1', role: 'SUPER_ADMIN' });
    await expect(tokens.verifyAccessToken(token)).rejects.toMatchObject({ status: 401 });
  });

  it('rejects an expired token and a token with an unknown role', async () => {
    const key = new TextEncoder().encode(secret);
    const expired = await new SignJWT({ role: 'PILGRIM' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('u1')
      .setIssuer('sevasadan')
      .setExpirationTime('-1m')
      .sign(key);
    const unknownRole = await new SignJWT({ role: 'ROOT' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('u1')
      .setIssuer('sevasadan')
      .setExpirationTime('5m')
      .sign(key);
    await expect(tokens.verifyAccessToken(expired)).rejects.toMatchObject({ status: 401 });
    await expect(tokens.verifyAccessToken(unknownRole)).rejects.toMatchObject({ status: 401 });
  });
});

describe('opaque tokens', () => {
  it('generates unique values and hashes deterministically', () => {
    const a = generateOpaqueToken();
    expect(a).not.toBe(generateOpaqueToken());
    expect(hashToken(a)).toBe(hashToken(a));
    expect(hashToken(a)).not.toBe(a);
  });
});
