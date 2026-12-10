import type { RequestHandler } from 'express';
import { hasPermission, type Permission } from '@sevasadan/shared';
import { errors } from '../lib/errors';
import type { TokenService } from '../modules/auth/token.service';

export function createAuthMiddleware(tokens: TokenService) {
  /** Requires a valid access token in the Authorization header. */
  const authenticate: RequestHandler = async (req, _res, next) => {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw errors.unauthorized();
    req.auth = await tokens.verifyAccessToken(token);
    next();
  };

  /** Requires the signed-in user's role to include every listed permission. */
  const requirePermission =
    (...permissions: Permission[]): RequestHandler =>
    (req, _res, next) => {
      if (!req.auth) throw errors.unauthorized();
      const role = req.auth.role;
      if (!permissions.every((permission) => hasPermission(role, permission)))
        throw errors.forbidden();
      next();
    };

  return { authenticate, requirePermission };
}

export type AuthMiddleware = ReturnType<typeof createAuthMiddleware>;

/**
 * Cookie-based endpoints (refresh, logout) must carry this header. A form on another site
 * cannot add it, which blocks cross-site request forgery.
 */
export const requireCsrfHeader: RequestHandler = (req, _res, next) => {
  if (req.headers['x-requested-with'] !== 'sevasadan')
    throw errors.forbidden('Missing request header');
  next();
};
