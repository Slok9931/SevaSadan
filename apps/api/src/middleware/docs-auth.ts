import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Env } from '../config/env';

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Basic auth for the API documentation. Open when no credentials are configured (local use). */
export function docsAuth(env: Pick<Env, 'DOCS_USER' | 'DOCS_PASSWORD'>): RequestHandler {
  return (req, res, next) => {
    const { DOCS_USER: user, DOCS_PASSWORD: password } = env;
    if (!user || !password) return next();

    const header = req.headers.authorization ?? '';
    const [scheme, encoded] = header.split(' ');
    if (scheme === 'Basic' && encoded) {
      const [givenUser = '', ...rest] = Buffer.from(encoded, 'base64').toString('utf8').split(':');
      if (safeEqual(givenUser, user) && safeEqual(rest.join(':'), password)) return next();
    }
    res
      .set('WWW-Authenticate', 'Basic realm="SevaSadan API docs"')
      .status(401)
      .send('Authentication required');
  };
}
