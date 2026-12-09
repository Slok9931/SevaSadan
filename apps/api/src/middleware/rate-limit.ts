import { rateLimit } from 'express-rate-limit';

/** Broad protection for every API route. Sensitive routes add their own stricter limits. */
export const globalRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests. Please try again shortly' },
  },
});
