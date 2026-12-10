import { createHash, randomBytes } from 'node:crypto';
import { ROLES, type Role } from '@sevasadan/shared';
import { jwtVerify, SignJWT } from 'jose';
import { errors } from '../../lib/errors';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const ISSUER = 'sevasadan';

export interface AccessClaims {
  userId: string;
  role: Role;
}

export function createTokenService(secret: string) {
  const key = new TextEncoder().encode(secret);

  return {
    signAccessToken(claims: AccessClaims): Promise<string> {
      return new SignJWT({ role: claims.role })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(claims.userId)
        .setIssuer(ISSUER)
        .setIssuedAt()
        .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
        .sign(key);
    },

    async verifyAccessToken(token: string): Promise<AccessClaims> {
      try {
        const { payload } = await jwtVerify(token, key, { issuer: ISSUER, algorithms: ['HS256'] });
        const role = ROLES.find((candidate) => candidate === payload.role);
        if (!payload.sub || !role) throw new Error('Malformed token');
        return { userId: payload.sub, role };
      } catch {
        throw errors.unauthorized('Your session has expired. Please sign in again');
      }
    },
  };
}

export type TokenService = ReturnType<typeof createTokenService>;

/** A random value handed to the browser. Only its hash is stored. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
