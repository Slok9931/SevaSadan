import { Router, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import {
  googleLoginInputSchema,
  pilgrimCodeRequestSchema,
  pilgrimCodeVerifySchema,
} from '@sevasadan/shared';
import { errors } from '../../lib/errors';
import { requireCsrfHeader, type AuthMiddleware } from '../../middleware/authenticate';
import type { AuthService, SessionResult } from './auth.service';

export const REFRESH_COOKIE = 'sevasadan_rt';
const COOKIE_PATH = '/api/v1/auth';

/** Sign-in endpoints get a much stricter limit than the rest of the API. */
const signInLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please try again later' },
  },
});

export function createAuthRouter(
  service: AuthService,
  auth: AuthMiddleware,
  options: { secureCookies: boolean },
): Router {
  const router = Router();
  router.use(cookieParser());

  const cookieOptions = {
    httpOnly: true,
    secure: options.secureCookies,
    sameSite: 'lax',
    path: COOKIE_PATH,
  } as const;

  const sendSession = (res: Response, result: SessionResult) => {
    res.cookie(REFRESH_COOKIE, result.refreshToken, {
      ...cookieOptions,
      expires: result.refreshExpiresAt,
    });
    res.json({ data: result.session });
  };

  router.post('/google', signInLimiter, async (req, res) => {
    const { credential } = googleLoginInputSchema.parse(req.body);
    sendSession(res, await service.loginWithGoogle(credential));
  });

  router.post('/pilgrim/code', signInLimiter, async (req, res) => {
    res.json({ data: await service.requestPilgrimCode(pilgrimCodeRequestSchema.parse(req.body)) });
  });

  router.post('/pilgrim/verify', signInLimiter, async (req, res) => {
    sendSession(res, await service.verifyPilgrimCode(pilgrimCodeVerifySchema.parse(req.body)));
  });

  router.post('/refresh', requireCsrfHeader, async (req, res) => {
    const token: unknown = req.cookies?.[REFRESH_COOKIE];
    if (typeof token !== 'string' || !token) throw errors.unauthorized();
    try {
      sendSession(res, await service.refresh(token));
    } catch (error) {
      res.clearCookie(REFRESH_COOKIE, cookieOptions);
      throw error;
    }
  });

  router.post('/logout', requireCsrfHeader, async (req, res) => {
    const token: unknown = req.cookies?.[REFRESH_COOKIE];
    await service.logout(typeof token === 'string' ? token : undefined);
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    res.status(204).end();
  });

  router.get('/me', auth.authenticate, async (req, res) => {
    res.json({ data: await service.getProfile(req.auth!.userId) });
  });

  return router;
}
