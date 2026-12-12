import { randomUUID } from 'node:crypto';
import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import * as Sentry from '@sentry/node';
import swaggerUi from 'swagger-ui-express';
import { getEnv } from './config/env';
import {
  createAdminBookingRouter,
  createPilgrimBookingRouter,
  createPublicBookingRouter,
} from './modules/bookings/booking.routes';
import type { Container } from './container';
import { createAuditRouter } from './modules/audit/audit.routes';
import {
  createAdminDonationRouter,
  createPublicDonationRouter,
  createWebhookRouter,
} from './modules/donations/donation.routes';
import { createMaintenanceRouter } from './modules/maintenance/maintenance.routes';
import { createAuthMiddleware } from './middleware/authenticate';
import { createAuthRouter } from './modules/auth/auth.routes';
import {
  createAdminPremisesRouter,
  createPublicPremisesRouter,
} from './modules/premises/premises.routes';
import { logger } from './lib/logger';
import { buildOpenApiDocument } from './docs/registry';
import { docsAuth } from './middleware/docs-auth';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { globalRateLimiter } from './middleware/rate-limit';
import { healthRouter } from './modules/health/health.routes';
import { publicConfigRouter } from './modules/public-config/public-config.routes';

export function createApp(container: Container): Express {
  const env = getEnv();
  const authMiddleware = createAuthMiddleware(container.tokens);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  // Health checks come first: no logging noise, no rate limit, no auth.
  app.use(healthRouter);
  app.use('/api/v1', healthRouter);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id = typeof incoming === 'string' && incoming.length <= 100 ? incoming : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
    }),
  );

  if (env.ENABLE_DOCS) {
    // Swagger UI needs inline scripts, so it gets its own relaxed security headers.
    app.use(
      '/docs',
      helmet({ contentSecurityPolicy: false }),
      docsAuth(env),
      swaggerUi.serve,
      swaggerUi.setup(buildOpenApiDocument()),
    );
  }

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
  // Razorpay's webhook needs the exact bytes it sent, so it is read before the JSON parser.
  app.use(
    '/api/v1/webhooks',
    express.raw({ type: '*/*', limit: '100kb' }),
    createWebhookRouter(container.donations),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(globalRateLimiter);

  app.use('/api/v1', publicConfigRouter);
  app.use(
    '/api/v1/auth',
    createAuthRouter(container.auth, authMiddleware, {
      secureCookies: env.NODE_ENV === 'production',
    }),
  );
  app.use('/api/v1', createPublicPremisesRouter(container.premises));
  app.use('/api/v1', createMaintenanceRouter(container.maintenance, env.MAINTENANCE_TOKEN));
  app.use('/api/v1', createPublicDonationRouter(container.donations, authMiddleware));
  app.use('/api/v1', createPublicBookingRouter(container.bookings));
  app.use('/api/v1', createPilgrimBookingRouter(container.bookings, authMiddleware));
  app.use(
    '/api/v1/admin',
    createAdminPremisesRouter(container.premises, authMiddleware, container.audit),
  );
  app.use(
    '/api/v1/admin',
    createAdminBookingRouter(container.bookings, authMiddleware, container.audit),
  );
  app.use('/api/v1/admin', createAuditRouter(container.audit, authMiddleware));
  app.use(
    '/api/v1/admin',
    createAdminDonationRouter(container.donations, authMiddleware, container.audit),
  );

  app.use(notFoundHandler);
  Sentry.setupExpressErrorHandler(app);
  app.use(errorHandler);

  return app;
}
